"use client";

import { useState } from "react";
import { plural } from "@/lib/format";

export type Day = { date: string; completed: number };
const label = (iso: string, long = false) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-IN", long ? { weekday: "long", day: "numeric", month: "long" } : { day: "numeric", month: "short" });

/** Tasks completed per day. One series, so one colour and no legend. */
export function DailyChart({ days }: { days: Day[] }) {
  const [at, setAt] = useState<number | null>(null);
  const top = Math.max(4, ...days.map((d) => d.completed));
  const total = days.reduce((n, d) => n + d.completed, 0);
  const shown = at === null ? null : days[at];
  return (
    <figure>
      <figcaption className="mb-6"><span className="h2 block">Tasks completed each day</span><span className="text-muted" aria-live="polite">{shown ? `${label(shown.date, true)}: ${plural(shown.completed, "task")}` : `${plural(total, "task")} in the last 14 days`}</span></figcaption>
      <div className="flex">
        <div aria-hidden className="relative h-48 w-7 shrink-0 text-sm text-muted tabular-nums"><span className="absolute -top-3">{top}</span><span className="absolute -bottom-3">0</span></div>
        <div className="min-w-0 flex-1" onMouseLeave={() => setAt(null)}>
          <div className="flex h-48 border-t border-b border-t-line border-b-edge">
            {days.map((d, i) => (
              <button key={d.date} type="button" aria-label={`${label(d.date, true)}: ${plural(d.completed, "task")}`} onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)} onClick={() => setAt(i)}
                className={`flex flex-1 items-end justify-center px-px ${at === i ? "bg-lift" : ""}`}>
                <span className={`w-full max-w-6 rounded-t-[4px] bg-volt transition-[height] ${at !== null && at !== i ? "opacity-60" : ""}`} style={{ height: `${(d.completed / top) * 100}%` }} />
              </button>
            ))}
          </div>
          <div aria-hidden className="mt-2 flex justify-between text-sm text-muted"><span>{label(days[0].date)}</span><span>{label(days[7].date)}</span><span>Today</span></div>
        </div>
      </div>
    </figure>
  );
}
