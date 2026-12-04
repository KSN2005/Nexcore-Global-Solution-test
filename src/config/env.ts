import "server-only";
import { z } from "zod";

const schema = z.object({
  APP_ENV: z.enum(["development", "staging", "production"]).default("development"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  MONGODB_URI: z.string().trim().optional().transform((v) => v || undefined)
    .refine((v) => !v || /^mongodb(\+srv)?:\/\/.+/.test(v), "must start with mongodb:// or mongodb+srv://"),
  MONGODB_DB: z.string().trim().min(1).default("nexcore"),
  AUTH_SECRET: z.string().optional(),
  CORE_MODEL_PROVIDER: z.enum(["", "anthropic"]).optional().transform((v) => v || undefined),
  ANTHROPIC_API_KEY: z.string().optional().transform((v) => v || undefined),
  CORE_MODEL_FAST: z.string().default("claude-haiku-5-5"),
  CORE_MODEL_STRONG: z.string().default("claude-sonnet-5-5"),
  CORE_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(64).max(4000).default(600),
  CORE_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(8000),
  CORE_TTS_PROVIDER: z.enum(["", "azure"]).optional().transform((v) => v || undefined),
  AZURE_SPEECH_KEY: z.string().optional().transform((v) => v || undefined),
  AZURE_SPEECH_REGION: z.string().regex(/^[a-z0-9]+$/).default("centralindia"),
  CORE_TTS_VOICE_EN: z.string().regex(/^[a-zA-Z]{2}-[A-Z]{2}-\w+Neural$/).default("en-IN-NeerjaNeural"),
  CORE_TTS_VOICE_HI: z.string().regex(/^[a-zA-Z]{2}-[A-Z]{2}-\w+Neural$/).default("hi-IN-SwaraNeural"),
  SMTP_HOST: z.string().trim().optional().transform((v) => v || undefined),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_USER: z.string().optional().transform((v) => v || undefined),
  SMTP_PASSWORD: z.string().optional().transform((v) => v || undefined),
  SMTP_FROM: z.string().trim().email().optional().or(z.literal("")).transform((v) => v || undefined),
  LEAD_NOTIFY_TO: z.string().email().default("info@nexcoreglobalsolution.com"),
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().trim().optional().transform((v) => v || undefined),
  TURNSTILE_SECRET_KEY: z.string().trim().optional().transform((v) => v || undefined),
  STAGING_ACCESS_PASSWORD: z.string().optional().transform((v) => v || undefined),
  CORE_DAILY_LLM_BUDGET_TOKENS: z.coerce.number().int().min(1000).max(5_000_000).default(200_000),
  CORE_DAILY_TTS_BUDGET_CHARS: z.coerce.number().int().min(1000).max(10_000_000).default(100_000),
  ENABLE_PUBLIC_QUOTES: z.enum(["", "true", "false"]).optional().transform((v) => v === "true"),
}).superRefine((v, ctx) => {
  if (v.CORE_MODEL_PROVIDER === "anthropic" && !v.ANTHROPIC_API_KEY) ctx.addIssue({ code: "custom", path: ["ANTHROPIC_API_KEY"], message: "required when CORE_MODEL_PROVIDER=anthropic" });
  if (v.CORE_TTS_PROVIDER === "azure" && !v.AZURE_SPEECH_KEY) ctx.addIssue({ code: "custom", path: ["AZURE_SPEECH_KEY"], message: "required when CORE_TTS_PROVIDER=azure" });
  if ((v.SMTP_USER || v.SMTP_PASSWORD) && !v.SMTP_HOST) ctx.addIssue({ code: "custom", path: ["SMTP_HOST"], message: "required when SMTP credentials are configured" });
  if (v.APP_ENV !== "development") {
    if (!v.MONGODB_URI) ctx.addIssue({ code: "custom", path: ["MONGODB_URI"], message: "required outside development" });
    if (!v.AUTH_SECRET || v.AUTH_SECRET.length < 32) ctx.addIssue({ code: "custom", path: ["AUTH_SECRET"], message: "32+ characters required outside development" });
  }
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  // Fail fast at startup with a readable list, never print secret values.
  throw new Error("Invalid environment configuration:\n" +
    parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n"));
}
export const env = parsed.data;
export const isDev = env.APP_ENV === "development";
export function isPreviewDeployment() {
  return env.APP_ENV === "staging" || process.env.VERCEL_ENV === "preview" || process.env.CONTEXT === "deploy-preview";
}
export function isTurnstileRequired() {
  return env.APP_ENV !== "development" || isPreviewDeployment();
}
export function isTurnstileConfigured() {
  return Boolean(env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET_KEY);
}
