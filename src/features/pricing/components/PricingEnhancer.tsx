"use client";
import { useEffect } from "react";
import { openCore } from "@/features/core/lib/core-events";
import { enhancePricing, type PricingUIData } from "../lib/pricing-ui";

/** Adds filtering and the live calculator to the server-rendered pricing page. */
export function PricingEnhancer({ rootId, data }: { rootId: string; data: PricingUIData }) {
  useEffect(() => {
    const root = document.getElementById(rootId);
    if (!root) return;
    return enhancePricing(root, data, { openCore, initialService: new URLSearchParams(location.search).get("service") });
  }, [rootId, data]);
  return null;
}
