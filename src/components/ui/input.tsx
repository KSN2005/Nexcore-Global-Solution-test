import * as React from "react";
import { cn } from "@/lib/utils/cn";

const base = "w-full rounded-[4px] border border-olive/50 bg-bone px-3.5 text-[0.95rem] text-ink placeholder:text-muted transition-colors duration-200 focus-visible:border-olive focus-visible:ring-3 focus-visible:ring-sage-pale aria-[invalid=true]:border-error";
export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...p }, ref) => <input ref={ref} className={cn(base, "h-11", className)} {...p} />);
Input.displayName = "Input";
export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...p }, ref) => <textarea ref={ref} className={cn(base, "min-h-28 py-2.5", className)} {...p} />);
Textarea.displayName = "Textarea";
export const NativeSelect = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, ...p }, ref) => <select ref={ref} className={cn(base, "h-11", className)} {...p} />);
NativeSelect.displayName = "NativeSelect";
