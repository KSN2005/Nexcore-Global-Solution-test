import { z } from "zod";

export const LEAD_TOPICS = [
  "Company or LLP registration", "GST", "Income tax", "Accounting and bookkeeping", "ROC compliance", "Payroll",
  "Licences and registrations", "International accounting", "Website or software", "Branding or printing",
  "AI and automation", "Something else",
] as const;

export const CONSENT_TEXT =
  "I agree that NEXCORE GLOBAL SOLUTION PRIVATE LIMITED may contact me about this enquiry by email or phone.";

const phone = z.string().trim().regex(/^\+?[0-9 ()-]{7,20}$/, "Enter a valid phone number");

/** Shared by the contact form (client) and the API (server). The server is authoritative. */
export const leadInputSchema = z
  .object({
    name: z.string().trim().min(2, "Enter your name").max(120),
    email: z.union([z.literal(""), z.string().trim().email("Enter a valid email address").max(254)]).optional(),
    phone: z.union([z.literal(""), phone]).optional(),
    company: z.string().trim().max(160).optional(),
    country: z.string().trim().length(2).optional(),
    topic: z.enum(LEAD_TOPICS, { message: "Choose what you need help with" }),
    serviceSlug: z.string().trim().max(120).regex(/^[a-z0-9-]*$/).optional(),
    message: z.string().trim().min(10, "Tell us a little more (at least 10 characters)").max(4000),
    preferredDate: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).optional(),
    preferredSlot: z.union([z.literal(""), z.enum(["morning", "afternoon", "evening"])]).optional(),
    consent: z.literal(true, { message: "Please agree so we can reply to you" }),
    source: z.enum(["website", "core", "package_builder"]).default("website"),
    idempotencyKey: z.string().trim().min(8).max(80).regex(/^[a-zA-Z0-9_-]+$/).optional(),
    turnstileToken: z.string().trim().max(4096).optional(),
    website: z.string().max(0, "Submission rejected").optional(), // honeypot
  })
  .superRefine((v, ctx) => {
    if (!v.email && !v.phone) ctx.addIssue({ code: "custom", path: ["email"], message: "Give an email address or a phone number" });
    if (v.preferredDate) {
      const today = new Date(); today.setHours(0, 0, 0, 0);
      if (new Date(v.preferredDate + "T00:00:00") < today) ctx.addIssue({ code: "custom", path: ["preferredDate"], message: "Choose today or a later date" });
    }
  });

export type LeadInput = z.input<typeof leadInputSchema>;
export type LeadParsed = z.output<typeof leadInputSchema>;
