"use client";
import * as React from "react";
import * as A from "@radix-ui/react-accordion";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils/cn";
export const Accordion = A.Root;
export function AccordionItem({ className, ...p }: React.ComponentProps<typeof A.Item>) {
  return <A.Item className={cn("border-b border-line", className)} {...p} />;
}
export function AccordionTrigger({ className, children, ...p }: React.ComponentProps<typeof A.Trigger>) {
  return (
    <A.Header className="flex">
      <A.Trigger className={cn("flex flex-1 items-center justify-between gap-4 py-4 text-left font-medium hover:text-primary-text [&[data-state=open]>svg]:rotate-180", className)} {...p}>
        {children}<ChevronDown aria-hidden className="size-4 shrink-0 transition-transform" />
      </A.Trigger>
    </A.Header>
  );
}
export function AccordionContent({ className, children, ...p }: React.ComponentProps<typeof A.Content>) {
  // forceMount keeps answers in the server HTML (good for search engines); closed panels are hidden.
  return <A.Content forceMount className="overflow-hidden data-[state=closed]:hidden" {...p}><div className={cn("pb-4 text-muted", className)}>{children}</div></A.Content>;
}
