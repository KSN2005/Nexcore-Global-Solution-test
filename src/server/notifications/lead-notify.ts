import "server-only";
import net from "node:net";
import tls from "node:tls";
import { env } from "@/config/env";
import type { NewLead } from "@/server/services/lead-service";

export type NotificationResult =
  | { status: "sent"; recipient: string }
  | { status: "unconfigured"; recipient: string; error: string }
  | { status: "failed"; recipient: string; error: string };

export interface MailMessage {
  from: string;
  to: string;
  replyTo?: string;
  subject: string;
  text: string;
}

export interface SmtpConfig {
  host: string;
  port: number;
  user?: string;
  password?: string;
  timeoutMs?: number;
}

export type MailSender = (cfg: SmtpConfig, msg: MailMessage) => Promise<void>;

const cleanHeader = (v: string) => v.replace(/[\r\n]+/g, " ").trim();
const dotStuff = (v: string) => v.replace(/\r?\n/g, "\r\n").replace(/^\./gm, "..");

type Sock = net.Socket | tls.TLSSocket;

function readResponse(socket: Sock): Promise<{ code: number; lines: string[] }> {
  return new Promise((resolve, reject) => {
    let buf = "";
    const lines: string[] = [];
    const onData = (chunk: Buffer) => {
      buf += chunk.toString("utf8");
      while (true) {
        const idx = buf.indexOf("\n");
        if (idx < 0) break;
        const line = buf.slice(0, idx).replace(/\r$/, "");
        buf = buf.slice(idx + 1);
        if (!line) continue;
        lines.push(line);
        if (/^\d{3} /.test(line)) {
          cleanup();
          resolve({ code: Number(line.slice(0, 3)), lines });
          return;
        }
      }
    };
    const onErr = (err: Error) => { cleanup(); reject(err); };
    const onClose = () => { cleanup(); reject(new Error("SMTP connection closed unexpectedly")); };
    const cleanup = () => {
      socket.off("data", onData);
      socket.off("error", onErr);
      socket.off("close", onClose);
    };
    socket.on("data", onData);
    socket.on("error", onErr);
    socket.on("close", onClose);
  });
}

async function cmd(socket: Sock, line: string, expected: number | number[]) {
  socket.write(line + "\r\n");
  const res = await readResponse(socket);
  const okCodes = Array.isArray(expected) ? expected : [expected];
  if (!okCodes.includes(res.code)) throw new Error(`SMTP ${res.code}: ${res.lines.at(-1) ?? "unexpected response"}`);
  return res;
}

/** Zero-dependency SMTP client (STARTTLS / SMTPS) for lead notifications. */
export async function sendSmtpMail(cfg: SmtpConfig, msg: MailMessage): Promise<void> {
  const timeoutMs = cfg.timeoutMs ?? 8000;
  let socket: Sock = cfg.port === 465
    ? tls.connect({ host: cfg.host, port: cfg.port, servername: cfg.host })
    : net.connect({ host: cfg.host, port: cfg.port });
  socket.setTimeout(timeoutMs, () => socket.destroy(new Error("SMTP socket timeout")));

  try {
    const greet = await readResponse(socket);
    if (greet.code !== 220) throw new Error(`SMTP greeting ${greet.code}`);

    const helo = await cmd(socket, "EHLO nexcoreglobalsolution.com", [250]);
    const caps = helo.lines.join("\n").toUpperCase();
    if (cfg.port !== 465 && caps.includes("STARTTLS")) {
      await cmd(socket, "STARTTLS", 220);
      socket = await new Promise<tls.TLSSocket>((resolve, reject) => {
        const ts = tls.connect({ socket, host: cfg.host, servername: cfg.host }, () => resolve(ts));
        ts.once("error", reject);
      });
      socket.setTimeout(timeoutMs, () => socket.destroy(new Error("SMTP TLS timeout")));
      await cmd(socket, "EHLO nexcoreglobalsolution.com", 250);
    }

    if (cfg.user && cfg.password) {
      if (cfg.port !== 465 && !(socket instanceof tls.TLSSocket)) {
        throw new Error("SMTP server does not support STARTTLS; refusing to send credentials over plaintext");
      }
      await cmd(socket, "AUTH LOGIN", 334);
      await cmd(socket, Buffer.from(cfg.user, "utf8").toString("base64"), 334);
      await cmd(socket, Buffer.from(cfg.password, "utf8").toString("base64"), 235);
    }

    await cmd(socket, `MAIL FROM:<${cleanHeader(msg.from)}>`, 250);
    await cmd(socket, `RCPT TO:<${cleanHeader(msg.to)}>`, [250, 251]);
    await cmd(socket, "DATA", 354);

    const headers = [
      `From: ${cleanHeader(msg.from)}`,
      `To: ${cleanHeader(msg.to)}`,
      msg.replyTo ? `Reply-To: ${cleanHeader(msg.replyTo)}` : "",
      `Subject: ${cleanHeader(msg.subject)}`,
      `Date: ${new Date().toUTCString()}`,
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=utf-8",
    ].filter(Boolean).join("\r\n");

    socket.write(`${headers}\r\n\r\n${dotStuff(msg.text)}\r\n.\r\n`);
    const dataRes = await readResponse(socket);
    if (dataRes.code !== 250) throw new Error(`SMTP DATA ${dataRes.code}`);
    await cmd(socket, "QUIT", 221).catch(() => {});
  } finally {
    socket.destroy();
  }
}

export function buildLeadEmail(lead: NewLead, recipient: string, from: string): MailMessage {
  const lines = [
    `Reference: ${lead.reference}`,
    `Name: ${lead.name}`,
    lead.company ? `Company: ${lead.company}` : "",
    lead.email ? `Email: ${lead.email}` : "",
    lead.phone ? `Phone: ${lead.phone}` : "",
    lead.country ? `Country: ${lead.country}` : "",
    `Topic: ${lead.topic}`,
    lead.serviceSlug ? `Service: ${lead.serviceSlug}` : "",
    lead.preferredDate ? `Preferred date: ${lead.preferredDate.toISOString().slice(0, 10)}` : "",
    lead.preferredSlot ? `Preferred slot: ${lead.preferredSlot}` : "",
    `Source: ${lead.source}`,
    "",
    "Message:",
    lead.message,
  ].filter(Boolean);
  return {
    from: cleanHeader(from),
    to: cleanHeader(recipient),
    replyTo: lead.email ? cleanHeader(lead.email) : undefined,
    subject: cleanHeader(`[NexCore Enquiry ${lead.reference}] ${lead.topic} — ${lead.name}`),
    text: lines.join("\n"),
  };
}

export async function notifyLeadCreated(
  lead: NewLead,
  deps?: { smtp?: Partial<SmtpConfig>; recipient?: string; from?: string; send?: MailSender },
): Promise<NotificationResult> {
  const recipient = deps?.recipient ?? env.LEAD_NOTIFY_TO;
  const host = deps?.smtp?.host ?? env.SMTP_HOST;
  if (!host) {
    return { status: "unconfigured", recipient, error: "SMTP_HOST is not configured" };
  }
  const user = deps?.smtp?.user ?? env.SMTP_USER;
  const password = deps?.smtp?.password ?? env.SMTP_PASSWORD;
  const from = deps?.from ?? env.SMTP_FROM ?? (user?.includes("@") ? user : recipient);
  const cfg: SmtpConfig = {
    host,
    port: deps?.smtp?.port ?? env.SMTP_PORT,
    user,
    password,
    timeoutMs: deps?.smtp?.timeoutMs ?? 8000,
  };
  const sender = deps?.send ?? sendSmtpMail;
  try {
    await sender(cfg, buildLeadEmail(lead, recipient, from));
    return { status: "sent", recipient };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unknown SMTP error";
    return { status: "failed", recipient, error: msg.slice(0, 240) };
  }
}
