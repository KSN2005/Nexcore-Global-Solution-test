"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";

const KEY = "nexcore-intro-dismissed-v1";
const noop = () => () => {};
let dismissedInMemory = false;

function markDismissed() {
  dismissedInMemory = true;
  try { sessionStorage.setItem(KEY, "1"); } catch {}
}

function eligible() {
  if (dismissedInMemory) return false;
  try { if (sessionStorage.getItem(KEY) === "1") return false; } catch {}
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType ?? ""))) return false;
  return !new URLSearchParams(window.location.search).has("nointro");
}

/**
 * Plays NexCore's supplied intro video on the first visit to Home (/) per tab
 * session. Skipped for non-home routes, reduced motion, Save-Data, slow
 * connections, and when autoplay is blocked. Rendered only after hydration so
 * all homepage content stays in SSR HTML.
 */
export function IntroAnimation({
  src = "/assets/intro/nexcore-intro-720.mp4",
  mobileSrc = "/assets/intro/nexcore-intro-360.mp4",
  poster = "/assets/intro/nexcore-intro-poster.jpg",
}: { src?: string; mobileSrc?: string; poster?: string }) {
  const pathname = usePathname();
  const canPlay = useSyncExternalStore(noop, eligible, () => false);
  const [done, setDone] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const show = pathname === "/" && canPlay && !done;

  const video = useRef<HTMLVideoElement>(null);
  const skipBtn = useRef<HTMLButtonElement>(null);
  const finishedRef = useRef(false);
  const fadeTimer = useRef<number | null>(null);

  const finish = useCallback((reason: string) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    document.documentElement.dataset.introEnded = reason;
    document.documentElement.style.overflow = "";
    markDismissed();
    if (document.activeElement === skipBtn.current) skipBtn.current?.blur();
    setLeaving(true);
    fadeTimer.current = window.setTimeout(() => setDone(true), 320);
  }, []);

  useEffect(() => {
    if (!show) return;
    let active = true;
    const mountedAt = Date.now();
    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    skipBtn.current?.focus();

    const v = video.current;
    const failsafe = window.setTimeout(() => finish("timeout"), 15000);
    let canPlayListener: (() => void) | null = null;

    const tryPlay = () => {
      if (!active || !v || finishedRef.current) return;
      v.play().catch((e: Error) => {
        if (!active || finishedRef.current) return;
        // AbortError occurs on reload or React Strict Mode remount; retry when playable.
        if (e.name === "AbortError") {
          if (v.readyState >= 3) {
            queueMicrotask(() => tryPlay());
          } else {
            canPlayListener = () => tryPlay();
            v.addEventListener("canplay", canPlayListener, { once: true });
          }
        } else {
          finish("autoplay-blocked:" + e.name);
        }
      });
    };
    void tryPlay();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish("escape");
    };
    window.addEventListener("keydown", onKey);

    return () => {
      active = false;
      window.clearTimeout(failsafe);
      if (fadeTimer.current !== null) {
        window.clearTimeout(fadeTimer.current);
        fadeTimer.current = null;
      }
      if (v && canPlayListener) v.removeEventListener("canplay", canPlayListener);
      window.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = prevOverflow;
      // Only treat real navigation away (>250ms) as dismissed; ignore React Strict Mode double-mount.
      if (!finishedRef.current && Date.now() - mountedAt > 250) {
        markDismissed();
      }
    };
  }, [show, finish]);

  if (!show) return null;

  const isMobile = typeof window !== "undefined" && window.matchMedia("(max-width: 640px)").matches;

  return (
    <div
      role="dialog"
      aria-label="NexCore introduction"
      aria-modal="true"
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-bone transition-opacity duration-300 ${
        leaving ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <video
        ref={video}
        src={isMobile ? mobileSrc : src}
        muted
        playsInline
        preload="auto"
        poster={poster}
        onEnded={() => finish("ended")}
        onError={() => finish("error")}
        className="h-full w-full object-contain"
        aria-hidden
      />
      <button
        ref={skipBtn}
        type="button"
        onClick={() => finish("skip")}
        className="absolute bottom-6 right-6 inline-flex min-h-11 cursor-pointer items-center justify-center rounded-[4px] border border-sage bg-bone px-5 py-2.5 text-sm font-semibold text-olive transition-colors hover:border-olive hover:bg-sage-pale focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-olive"
      >
        Skip intro
      </button>
    </div>
  );
}
