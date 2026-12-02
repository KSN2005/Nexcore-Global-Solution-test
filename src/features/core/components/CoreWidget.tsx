"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Maximize2, X } from "lucide-react";
import { CoreOrb } from "./CoreOrb";
import { CoreChat } from "./CoreChat";
import { CORE_OPEN } from "../lib/core-events";

type LauncherPos =
  | { mode: "float" }
  | { mode: "above-footer"; bottom: number }
  | { mode: "docked"; top: number; right: number };

export function CoreWidget() {
  const [open, setOpen] = useState(false);
  const [initial, setInitial] = useState<string>();
  const [pos, setPos] = useState<LauncherPos>({ mode: "float" });
  const btnRef = useRef<HTMLButtonElement>(null);
  const router = useRouter();
  const pathname = usePathname();

  function focusPageComposer() {
    const el = document.querySelector<HTMLTextAreaElement>("main form textarea");
    el?.focus();
    requestAnimationFrame(() => document.querySelector<HTMLTextAreaElement>("main form textarea")?.focus());
  }

  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<string | undefined>).detail;
      if (pathname === "/core") {
        setOpen(false);
        focusPageComposer();
        return;
      }
      if (d) setInitial(d);
      setOpen(true);
    };
    window.addEventListener(CORE_OPEN, on);
    return () => window.removeEventListener(CORE_OPEN, on);
  }, [pathname]);

  useEffect(() => {
    if (open || pathname === "/core") return;

    let raf = 0;
    const measure = () => {
      raf = 0;
      const footer = document.querySelector("footer");
      if (!footer) {
        setPos({ mode: "float" });
        return;
      }

      const vh = window.innerHeight;
      const vw = window.innerWidth;
      const fr = footer.getBoundingClientRect();
      const header = document.querySelector("header");
      const headerBottom = header ? Math.max(0, header.getBoundingClientRect().bottom) : 0;
      const btnH = btnRef.current?.offsetHeight || 50;
      const defaultBottom = 20;
      const clearance = 12;

      // Footer hasn't reached the default floating launcher area yet
      if (fr.top >= vh - defaultBottom - clearance) {
        setPos((prev) => (prev.mode === "float" ? prev : { mode: "float" }));
        return;
      }

      // Pick first visible reserved dock inside the safe viewport range [headerBottom, vh]
      const docks = Array.from(document.querySelectorAll<HTMLElement>("[data-core-dock]"))
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.width > 0 && r.height > 0);
      const safeDock = docks.find((r) => r.top >= headerBottom + 4 && r.bottom <= vh - 8);
      const aboveFooterTop = fr.top - clearance - btnH;

      // If lifting above footer still has clear space below sticky header, ride cleanly above the footer border
      if (aboveFooterTop >= headerBottom + 10) {
        const nextBottom = Math.round(vh - fr.top + clearance);
        setPos((prev) =>
          prev.mode === "above-footer" && prev.bottom === nextBottom
            ? prev
            : { mode: "above-footer", bottom: nextBottom },
        );
        return;
      }

      if (safeDock) {
        const dockTop = Math.round(safeDock.bottom - btnH);
        const dockRight = Math.max(16, Math.round(vw - safeDock.right));
        setPos((prev) =>
          prev.mode === "docked" && prev.top === dockTop && prev.right === dockRight
            ? prev
            : { mode: "docked", top: dockTop, right: dockRight },
        );
        return;
      }

      // High-zoom fallback when a tall footer spans a very short viewport
      const partialDock = docks.find((r) => r.bottom <= vh && r.bottom - btnH >= 0);
      if (partialDock) {
        const dockTop = Math.round(partialDock.bottom - btnH);
        const dockRight = Math.max(16, Math.round(vw - partialDock.right));
        setPos({ mode: "docked", top: dockTop, right: dockRight });
        return;
      }

      setPos({ mode: "float" });
    };

    const schedule = () => {
      if (!raf) raf = window.requestAnimationFrame(measure);
    };

    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    const ro = new ResizeObserver(schedule);
    const footer = document.querySelector("footer");
    if (footer) ro.observe(footer);

    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      ro.disconnect();
    };
  }, [open, pathname]);

  function openCorePage() {
    setOpen(false);
    if (pathname === "/core") {
      focusPageComposer();
      return;
    }
    router.push("/core");
  }

  if (pathname === "/core" && !open) return null;

  const btnStyle: React.CSSProperties =
    pos.mode === "docked"
      ? { top: `${pos.top}px`, right: `${pos.right}px` }
      : pos.mode === "above-footer"
        ? { bottom: `max(${pos.bottom}px, env(safe-area-inset-bottom))`, right: "max(1.25rem, env(safe-area-inset-right))" }
        : { bottom: "max(1.25rem, env(safe-area-inset-bottom))", right: "max(1.25rem, env(safe-area-inset-right))" };

  return (
    <div className="print:hidden">
      {open ? (
        <div
          role="dialog"
          aria-label="CORE assistant"
          style={{
            bottom: "max(1rem, env(safe-area-inset-bottom))",
            right: "max(1rem, env(safe-area-inset-right))",
          }}
          className="fixed z-50 flex h-[min(600px,calc(100dvh-2rem))] w-[min(400px,calc(100vw-2rem))] flex-col overflow-hidden rounded-[6px] border border-sage/50 bg-moss"
        >
          <div className="flex shrink-0 items-center gap-3 border-b border-dline bg-moss px-4 py-3 text-parchment">
            <CoreOrb size={34} />
            <div className="min-w-0 flex-1">
              <p className="font-display text-[17px] font-bold leading-tight tracking-tight text-parchment">CORE</p>
              <p className="truncate text-xs leading-snug text-sage-pale">The intelligence behind your business</p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button type="button" onClick={openCorePage} className="rounded-[4px] p-1.5 text-parchment transition-colors hover:bg-olive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage" aria-label="Open CORE page" title="Open CORE page"><Maximize2 className="size-[18px]" aria-hidden /></button>
              <button type="button" onClick={() => setOpen(false)} className="rounded-[4px] p-1.5 text-parchment transition-colors hover:bg-olive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage" aria-label="Close CORE"><X className="size-5" aria-hidden /></button>
            </div>
          </div>
          <div className="min-h-0 flex-1"><CoreChat compact initial={initial} /></div>
        </div>
      ) : (
        <button
          ref={btnRef}
          type="button"
          style={btnStyle}
          onClick={() => setOpen(true)}
          className="fixed z-30 flex cursor-pointer items-center gap-2 rounded-[6px] border border-sage/60 bg-moss p-2 text-parchment transition-colors duration-150 hover:border-sage hover:bg-olive active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage sm:pr-4"
        >
          <CoreOrb size={32} /><span className="max-sm:sr-only font-semibold">Ask CORE</span>
        </button>
      )}
    </div>
  );
}
