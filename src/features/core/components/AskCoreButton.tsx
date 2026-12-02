"use client";
import { Button } from "@/components/ui/button";
import { openCore } from "../lib/core-events";
import { CoreOrb } from "./CoreOrb";

export function AskCoreButton({ question, label = "Ask CORE", dark = false }: { question?: string; label?: string; dark?: boolean }) {
  return (
    <Button
      variant={dark ? "outlineLight" : "secondary"}
      size="lg"
      onClick={() => openCore(question)}
      className={dark ? "border-sage bg-moss text-parchment hover:border-bone hover:bg-olive" : "border-olive/50 bg-bone text-olive hover:border-olive hover:bg-sage-pale"}
    >
      <CoreOrb size={18} />
      <span>{label}</span>
    </Button>
  );
}
