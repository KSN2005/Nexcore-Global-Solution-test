"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/card";

type Hit = { slug: string; name: string; division: string; divisionName: string };

export function SearchDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");

  const short = q.trim().length < 2;
  useEffect(() => {
    if (short) return;
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      setState("loading");
      try {
        const r = await fetch(`/api/v1/services?q=${encodeURIComponent(q.trim())}&limit=10`, { signal: ctl.signal });
        if (!r.ok) throw new Error();
        setHits((await r.json()).data); setState("idle");
      } catch (e) { if ((e as Error).name !== "AbortError") setState("error"); }
    }, 200);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [q, short]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined} className="p-0">
        <DialogTitle className="sr-only">Search services</DialogTitle>
        <div className="flex items-center gap-3 border-b border-sage px-4 pr-14">
          <Search className="size-5 text-muted" aria-hidden />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search services, e.g. GST or website"
            aria-label="Search services" className="h-14 flex-1 bg-transparent text-ink placeholder:text-muted outline-none" />
        </div>
        <div className="max-h-[55vh] overflow-y-auto p-2" aria-live="polite">
          {!short && state === "loading" && <div className="space-y-2 p-2"><Skeleton className="h-9" /><Skeleton className="h-9" /><Skeleton className="h-9" /></div>}
          {!short && state === "error" && <p className="p-4 text-error">Search isn&apos;t available right now. Try again in a moment.</p>}
          {!short && state === "idle" && hits.length === 0 && <p className="p-4 text-muted">No services match &ldquo;{q}&rdquo;. Try a shorter word.</p>}
          {short && <p className="p-4 text-sm text-muted">Type at least two letters.</p>}
          <ul>
            {!short && state === "idle" && hits.map((h) => (
              <li key={h.slug}>
                <Link href={`/services/${h.division}/${h.slug}`} onClick={() => onOpenChange(false)}
                  className="flex items-baseline justify-between gap-4 rounded-[4px] px-3 py-2.5 hover:bg-sage-pale">
                  <span className="font-medium">{h.name}</span><span className="text-right text-xs text-muted">{h.divisionName}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </DialogContent>
    </Dialog>
  );
}
