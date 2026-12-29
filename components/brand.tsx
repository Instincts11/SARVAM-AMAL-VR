/** An infinity loop that ends in a tick: work goes round until it is checked. */
export function Mark({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 32" className={className} fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M24 16C20 9 16 6 11.5 6a9.5 9.5 0 0 0 0 19.5C16 25.5 20 22 24 16s8-9.5 12.5-9.5c5 0 8 3.5 8.5 7.5" />
      <path d="M29.5 21.5l5 5L45 16" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <Mark className="size-9 text-volt" />
      <span className="display text-xl">SAKSHAM</span>
    </span>
  );
}

/** Saathi, the helper: a visor and a collar. Appears only where a person is waiting or starting. */
export function Saathi({ mood = "ready", className = "size-20" }: { mood?: "ready" | "listening" | "working" | "done" | "sorry"; className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 72c0-11 9-19 24-19s24 8 24 19z" fill="#D5FF36" />
      <path d="M33 54l7 9 7-9" stroke="#10110E" strokeWidth="3" />
      <rect x="15" y="9" width="50" height="40" rx="17" fill="#F5F5ED" />
      <rect x="21" y="18" width="38" height="21" rx="10.5" fill="#10110E" />
      <g stroke="#D5FF36" strokeWidth="4">
        {mood === "working" ? <path d="M30 28.5h4M46 28.5h4" className="animate-pulse" />
          : mood === "sorry" ? <path d="M29 30l5-3M46 27l5 3" />
            : mood === "done" ? <path d="M29 30c1-4 5-4 6 0M45 30c1-4 5-4 6 0" />
              : <path d="M32 26.5v4M48 26.5v4" />}
      </g>
      {mood === "listening" && <path d="M71 20c4 5 4 13 0 18M77 15c5 8 5 20 0 28" stroke="#D5FF36" strokeWidth="3" />}
    </svg>
  );
}
