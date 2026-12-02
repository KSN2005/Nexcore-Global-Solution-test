/** CORE's mark: the two bands of the NexCore symbol orbiting a core. */
export function CoreOrb({ size = 40, animate = true }: { size?: number; animate?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden className="shrink-0">
      <circle cx="20" cy="20" r="19" fill="#22301F" stroke="#A3AB84" strokeWidth="1" />
      <g className={animate ? "origin-center motion-safe:animate-[spin_10s_linear_infinite]" : undefined} style={{ transformBox: "fill-box" }}>
        <ellipse cx="20" cy="20" rx="13" ry="5.5" fill="none" stroke="#3C4A2A" strokeWidth="2.4" transform="rotate(35 20 20)" />
        <ellipse cx="20" cy="20" rx="13" ry="5.5" fill="none" stroke="#A3AB84" strokeWidth="2.4" transform="rotate(-35 20 20)" />
      </g>
      <circle cx="20" cy="20" r="3.6" fill="#F8F5EC" />
    </svg>
  );
}
