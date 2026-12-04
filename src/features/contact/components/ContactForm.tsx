"use client";
import { useEffect, useId, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { leadInputSchema, LEAD_TOPICS, CONSENT_TEXT, type LeadInput } from "@/features/contact/schemas/lead";
import { Input, Textarea, NativeSelect } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { COMPANY } from "@/config/site";

type Result = { kind: "sent"; text: string } | { kind: "failed"; text: string } | null;
type AttemptState = { busy: boolean; sig: string; key: string };
const formAttempts = new Map<string, AttemptState>();
const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement | string,
        opts: {
          sitekey: string;
          callback: (t: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: () => void;
        },
      ) => string;
      reset: (id?: string) => void;
      remove: (id: string) => void;
    };
  }
}

function newAttemptKey() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
    return "nxl-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function ContactForm({ defaultTopic, defaultMessage, serviceSlug, source = "website", narrow = false }: {
    defaultTopic?: string; defaultMessage?: string; serviceSlug?: string; source?: "website" | "package_builder"; narrow?: boolean;
}) {
    const formId = useId();
    const boxId = `cf-turnstile-${formId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
    const [result, setResult] = useState<Result>(null);
    const [botToken, setBotToken] = useState<string>("");
    const [widgetId, setWidgetId] = useState<string | null>(null);
    const today = new Date().toISOString().slice(0, 10);

    useEffect(() => () => { formAttempts.delete(formId); }, [formId]);

    useEffect(() => {
        if (!TURNSTILE_SITE_KEY) return;
        let mounted = true;
        let renderedId: string | undefined;
        const mount = () => {
            const el = document.getElementById(boxId);
            if (!mounted || !el || !window.turnstile || renderedId) return;
            renderedId = window.turnstile.render(el, {
                sitekey: TURNSTILE_SITE_KEY,
                callback: (t) => setBotToken(t),
                "expired-callback": () => setBotToken(""),
                "error-callback": () => {
                    setBotToken("");
                    setResult({ kind: "failed", text: "Security verification could not complete. Please refresh the check or contact us directly." });
                },
            });
            setWidgetId(renderedId);
        };
        if (window.turnstile) {
            mount();
        } else {
            const s = document.createElement("script");
            s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
            s.async = true;
            s.defer = true;
            s.onload = mount;
            s.onerror = () => {
                setResult({ kind: "failed", text: "Security verification could not load in your browser. Please disable script blockers for this page or contact us directly." });
            };
            document.head.appendChild(s);
        }
        return () => {
            mounted = false;
            if (renderedId && window.turnstile) window.turnstile.remove(renderedId);
        };
    }, [boxId]);

    const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<LeadInput>({
        resolver: zodResolver(leadInputSchema),
        defaultValues: {
            topic: (LEAD_TOPICS as readonly string[]).includes(defaultTopic ?? "") ? (defaultTopic as LeadInput["topic"]) : undefined,
            message: defaultMessage ?? "", serviceSlug, source, email: "", phone: "", preferredDate: "", preferredSlot: ""
        },
        shouldFocusError: true,
    });

    async function onSubmit(values: LeadInput) {
        const cur = formAttempts.get(formId);
        if (cur?.busy) return;
        if (TURNSTILE_SITE_KEY && !botToken) {
            setResult({ kind: "failed", text: "Please complete the verification check before submitting." });
            return;
        }
        const sig = JSON.stringify(values);
        const key = cur && cur.sig === sig ? cur.key : newAttemptKey();
        const state: AttemptState = { busy: true, sig, key };
        formAttempts.set(formId, state);
        setResult(null);
        try {
            const r = await fetch("/api/v1/leads", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    ...values,
                    idempotencyKey: key,
                    ...(TURNSTILE_SITE_KEY ? { turnstileToken: botToken } : {}),
                }),
            });
            const body = await r.json().catch(() => ({}));
            if ((r.status === 201 || r.status === 200) && body?.data?.reference) {
                formAttempts.delete(formId);
                setResult({ kind: "sent", text: `${body.data.message} Your reference is ${body.data.reference}.` });
                return;
            }
            if (r.status === 422 && body?.error?.fields) {
                for (const [k, v] of Object.entries(body.error.fields as Record<string, string>)) setError(k as keyof LeadInput, { message: v });
                return;
            }
            const reason = body?.error?.message ?? "Your enquiry was not saved.";
            setResult({ kind: "failed", text: `${reason} Your details are still in the form—please try again in a moment.` });
        } catch {
            setResult({ kind: "failed", text: "Your enquiry was not sent because our server couldn't be reached. Your details are still in the form—please try again." });
        } finally {
            state.busy = false;
            if (TURNSTILE_SITE_KEY && widgetId && window.turnstile) {
                setBotToken("");
                window.turnstile.reset(widgetId);
            }
        }
    }

    if (result?.kind === "sent") return <Alert tone="success"><p className="font-display text-lg font-bold">Thank you.</p><p className="mt-1">{result.text}</p></Alert>;

    const span = narrow ? "" : "sm:col-span-2";
    const err = (k: keyof LeadInput) => errors[k]?.message ? <p id={`cf-${k}-err`} className="mt-1 text-sm text-error">{String(errors[k]?.message)}</p> : null;
    const a = (k: keyof LeadInput) => ({ "aria-invalid": !!errors[k], "aria-describedby": errors[k] ? `cf-${k}-err` : undefined });

    return (
        <form noValidate onSubmit={handleSubmit(onSubmit)} className={narrow ? "grid gap-5" : "grid gap-5 sm:grid-cols-2"}>
            <div><Label htmlFor="cf-name">Name</Label><Input id="cf-name" autoComplete="name" {...register("name")} {...a("name")} />{err("name")}</div>
            <div><Label htmlFor="cf-company">Company <span className="font-normal text-muted">(optional)</span></Label><Input id="cf-company" autoComplete="organization" {...register("company")} /></div>
            <div><Label htmlFor="cf-email">Email</Label><Input id="cf-email" type="email" autoComplete="email" {...register("email")} {...a("email")} />{err("email")}</div>
            <div><Label htmlFor="cf-phone">Phone</Label><Input id="cf-phone" type="tel" autoComplete="tel" {...register("phone")} {...a("phone")} />{err("phone")}</div>
            <div className={span}><Label htmlFor="cf-topic">What do you need help with?</Label>
                <NativeSelect id="cf-topic" defaultValue="" {...register("topic")} {...a("topic")}>
                    <option value="" disabled>Choose a topic</option>{LEAD_TOPICS.map((t) => <option key={t}>{t}</option>)}
                </NativeSelect>{err("topic")}</div>
            <div className={span}><Label htmlFor="cf-message">Message</Label><Textarea id="cf-message" rows={4} {...register("message")} {...a("message")} />{err("message")}</div>
            <fieldset className={narrow ? "grid gap-5" : "grid gap-5 sm:col-span-2 sm:grid-cols-2"}>
                <legend className="mb-1 text-sm font-medium">Preferred consultation time <span className="font-normal text-muted">(optional)</span></legend>
                <div><Label htmlFor="cf-date" className="font-normal text-muted">Date</Label><Input id="cf-date" type="date" min={today} {...register("preferredDate")} {...a("preferredDate")} />{err("preferredDate")}</div>
                <div><Label htmlFor="cf-slot" className="font-normal text-muted">Time of day (IST)</Label>
                    <NativeSelect id="cf-slot" {...register("preferredSlot")}><option value="">Any time</option><option value="morning">Morning, 10am to 1pm</option><option value="afternoon">Afternoon, 1pm to 4pm</option><option value="evening">Evening, 4pm to 7pm</option></NativeSelect></div>
            </fieldset>
            <input type="text" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" {...register("website")} />
            <div className={span}>
                <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-0.5 size-4 accent-olive" {...register("consent")} {...a("consent")} /><span>{CONSENT_TEXT}</span></label>
                {err("consent")}
            </div>
            {TURNSTILE_SITE_KEY && <div id={boxId} className={span} />}
            {result?.kind === "failed" && <Alert tone="error" className={span}>{result.text} Please call {COMPANY.phones[0]} or email {COMPANY.email}.</Alert>}
            <div className={span}>
                <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">{isSubmitting ? "Sending…" : "Request consultation"}</Button>
                <p className="mt-2 text-xs text-muted">A preferred time is a request. We&apos;ll contact you to confirm it.</p>
            </div>
        </form>
    );
}
