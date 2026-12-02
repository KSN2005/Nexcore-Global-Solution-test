"use client";
import { useSyncExternalStore } from "react";
import { Globe } from "lucide-react";

export type RegionCode = "IN" | "US" | "OTHER";
export const REGIONS: { code: RegionCode; label: string; currency: "INR" | "USD" }[] = [
  { code: "IN", label: "India INR", currency: "INR" },
  { code: "US", label: "United States USD", currency: "USD" },
  { code: "OTHER", label: "Other", currency: "USD" },
];

const KEY = "nexcore-country";
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
};
const read = (): RegionCode => {
  try {
    const v = localStorage.getItem(KEY);
    return v === "US" || v === "OTHER" ? v : "IN";
  } catch {
    return "IN";
  }
};
function write(v: RegionCode) {
  try {
    localStorage.setItem(KEY, v);
  } catch {}
  listeners.forEach((l) => l());
}

export function useCountry() {
  return useSyncExternalStore(subscribe, read, () => "IN");
}

export function useCurrency(): "INR" | "USD" {
  const c = useCountry();
  return c === "IN" ? "INR" : "USD";
}

export function CountrySelect({ className }: { className?: string }) {
  const c = useCountry();
  return (
    <label className={`inline-flex items-center gap-1.5 text-[13px] ${className ?? ""}`}>
      <Globe className="size-3.5 shrink-0" aria-hidden />
      <span className="sr-only">Country and currency</span>
      <select
        value={c}
        onChange={(e) => write(e.target.value as RegionCode)}
        className="cursor-pointer bg-transparent py-0.5 text-[13px] font-medium outline-none [&>option]:bg-bone [&>option]:text-ink"
      >
        {REGIONS.map((x) => (
          <option key={x.code} value={x.code}>
            {x.label}
          </option>
        ))}
      </select>
    </label>
  );
}
