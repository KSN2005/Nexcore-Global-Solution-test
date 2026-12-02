"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { leadInputSchema, LEAD_TOPICS, CONSENT_TEXT, type LeadInput } from "@/features/contact/schemas/lead";
import { Input, Textarea, NativeSelect } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { COMPANY } from "@/config/site";

type Result = { kind: "sent"; text: string } | { kind: "failed"; text: string } | null;

export function ContactForm({ defaultTopic, defaultMessage, serviceSlug, source = "website", narrow = false }: {
    defaultTopic?: string; defaultMessage?: string; serviceSlug?: string; source?: "website" | "package_builder"; narrow?: boolean;
}) {
    const [result, setResult] = useState<Result>(null);
    const today = new Date().toISOString().slice(0, 10);
    const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<LeadInput>({
        resolver: zodResolver(leadInputSchema),
        defaultValues: {
            topic: (LEAD_TOPICS as readonly string[]).includes(defaultTopic ?? "") ? (defaultTopic as LeadInput["topic"]) : undefined,
            message: defaultMessage ?? "", serviceSlug, source, email: "", phone: "", preferredDate: "", preferredSlot: ""
        },
        shouldFocusError: true,
    });

    async function onSubmit(values: LeadInput) {
        setResult(null);
        try {
            const r = await fetch("/api/v1/leads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(values) });
            const body = await r.json().catch(() => ({}));
            if (r.status === 201) { setResult({ kind: "sent", text: `${body.data.message} Your reference is ${body.data.reference}.` }); return; }
            if (r.status === 422 && body?.error?.fields) {
                for (const [k, v] of Object.entries(body.error.fields as Record<string, string>)) setError(k as keyof LeadInput, { message: v });
                return;
            }
            setResult({ kind: "failed", text: body?.error?.message ?? "Your enquiry was not sent." });
        } catch {
            setResult({ kind: "failed", text: "Your enquiry was not sent because our server couldn't be reached." });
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
            {result?.kind === "failed" && <Alert tone="error" className={span}>{result.text} Please call {COMPANY.phones[0]} or email {COMPANY.email}.</Alert>}
            <div className={span}>
                <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">{isSubmitting ? "Sending…" : "Request consultation"}</Button>
                <p className="mt-2 text-xs text-muted">A preferred time is a request. We&apos;ll contact you to confirm it.</p>
            </div>
        </form>
    );
}
