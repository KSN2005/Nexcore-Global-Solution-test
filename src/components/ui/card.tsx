import * as React from "react";
import { cn } from "@/lib/utils/cn";

export function Card({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-[6px] border border-sage bg-bone transition-colors duration-200", className)} {...p} />;
}
export function Badge({ className, tone = "neutral", ...p }: React.HTMLAttributes<HTMLSpanElement> & { tone?: "neutral" | "olive" | "brass" | "gold" | "warning" | "success" }) {
  const tones = {
    neutral: "bg-parchment text-ink border border-sage",
    olive: "bg-sage-pale text-ink border border-sage",
    brass: "bg-bone text-ink border border-brass",
    gold: "bg-bone text-ink border border-brass",
    warning: "bg-parchment text-ink border border-brass",
    success: "bg-sage-pale text-success border border-success/50",
  };
  return <span className={cn("inline-flex items-center rounded-[4px] px-2.5 py-0.5 text-xs font-semibold tracking-wide", tones[tone], className)} {...p} />;
}
export function Skeleton({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden className={cn("animate-pulse rounded-[4px] bg-sage-pale", className)} {...p} />;
}
export function Alert({ className, tone = "warning", ...p }: React.HTMLAttributes<HTMLDivElement> & { tone?: "warning" | "error" | "success" | "info" }) {
  const tones = {
    warning: "border-brass bg-bone text-ink",
    error: "border-error/60 bg-bone text-error",
    success: "border-success/60 bg-bone text-success",
    info: "border-sage bg-bone text-ink",
  };
  return <div role={tone === "error" ? "alert" : "status"} className={cn("rounded-[6px] border p-4 text-sm", tones[tone], className)} {...p} />;
}
