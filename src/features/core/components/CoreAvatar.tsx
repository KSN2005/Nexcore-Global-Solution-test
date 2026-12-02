"use client";
import { useEffect, useRef } from "react";

/**
 * CORE's face. The lip-sync loop plays only while CORE is speaking; otherwise the still frame shows.
 * The clip is muted: the words come from the voice engine.
 */
export function CoreAvatar({ talking, listening = false, size = 44, rate = 1 }: { talking: boolean; listening?: boolean; size?: number; rate?: number }) {
  const v = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = v.current; if (!el) return;
    if (talking && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) { el.playbackRate = rate; void el.play().catch(() => {}); }
    else { el.pause(); el.currentTime = 0; }
  }, [talking, rate]);
  return (
    <span className={`relative inline-block shrink-0 rounded-full ${listening ? "ring-2 ring-sage ring-offset-2 ring-offset-espresso motion-safe:animate-pulse" : talking ? "ring-2 ring-ivory/70 ring-offset-2 ring-offset-espresso" : ""}`}
      style={{ width: size, height: size }}>
      <video ref={v} src="/core/avatar-talk.mp4" poster="/core/avatar-still.jpg" muted loop playsInline preload="auto" aria-hidden
        className="size-full rounded-full object-cover" />
      <span className="sr-only">{talking ? "CORE is speaking" : listening ? "CORE is listening" : "CORE"}</span>
    </span>
  );
}
