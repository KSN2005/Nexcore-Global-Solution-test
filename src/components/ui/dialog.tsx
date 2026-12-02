"use client";
import * as React from "react";
import * as D from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils/cn";
export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;
export const DialogTitle = D.Title;
export const DialogDescription = D.Description;
export function DialogContent({ className, children, side, ...p }: React.ComponentProps<typeof D.Content> & { side?: "right" | "center" }) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-ink/50" />
      <D.Content className={cn("fixed z-50 border border-sage bg-bone text-ink outline-none",
        side === "right" ? "inset-y-0 right-0 flex w-[min(420px,100vw)] flex-col" : "left-1/2 top-[10vh] w-[min(640px,92vw)] -translate-x-1/2 rounded-[6px]",
        className)} {...p}>
        {children}
        <D.Close className="absolute right-3 top-3 rounded-[4px] p-2 text-ink hover:bg-sage-pale" aria-label="Close"><X className="size-5" /></D.Close>
      </D.Content>
    </D.Portal>
  );
}
