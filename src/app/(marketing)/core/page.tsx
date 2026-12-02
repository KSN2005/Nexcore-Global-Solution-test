import type { Metadata } from "next";
import { CoreChat } from "@/features/core/components/CoreChat";
import { env } from "@/config/env";

export const metadata: Metadata = { title: "CORE, NexCore's business assistant", alternates: { canonical: "/core" } };

export default function CorePage() {
  const demoMode = !(env.CORE_MODEL_PROVIDER === "anthropic" && env.ANTHROPIC_API_KEY);
  return (
    <div className="min-h-[calc(100vh-112px)] bg-moss text-parchment">
      <CoreChat demoMode={demoMode} />
    </div>
  );
}
