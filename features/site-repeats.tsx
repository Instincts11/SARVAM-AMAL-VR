"use client";

import { BellRing, FileText, ListPlus } from "lucide-react";
import { useState } from "react";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** Three automations that can be built in the app exactly as written. `on` is the days each one runs. */
const RULES = [
  { Icon: ListPlus, when: "Every Monday at 08:30", act: "Add the task “Choose three things to finish”", on: [0] },
  { Icon: BellRing, when: "Every day at 19:00", act: "Remind me: “Write down today’s sales”", on: [0, 1, 2, 3, 4, 5, 6] },
  { Icon: FileText, when: "Every Friday at 18:00", act: "Make a PDF report of my week", on: [4] },
];

/** Switches that light up a week. Nothing is saved: the real ones are in the app. */
export function Repeats() {
  const [live, setLive] = useState([true, true, true]);
  const times = RULES.reduce((n, r, i) => n + (live[i] ? r.on.length : 0), 0);
  return (
    <div className="grid gap-4">
      <ul className="grid gap-3">{RULES.map(({ Icon, when, act }, i) => (
        <li key={when} className={`flex items-center gap-4 rounded-xl border p-4 transition-colors duration-300 sm:px-5 ${live[i] ? "border-volt/60 bg-card" : "border-line bg-obsidian"}`}>
          <span className={`grid size-11 shrink-0 place-items-center rounded-lg transition-colors duration-300 ${live[i] ? "bg-volt text-obsidian" : "bg-lift text-muted"}`}><Icon aria-hidden className="size-5" /></span>
          <span className="min-w-0 flex-1 leading-snug"><span className="block text-sm text-muted">{when}</span><span className="font-semibold">{act}</span></span>
          <button role="switch" aria-checked={live[i]} aria-label={`${when}: ${act}`} onClick={() => setLive(live.map((x, k) => (k === i ? !x : x)))} className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${live[i] ? "bg-volt" : "bg-edge"}`}><span className={`absolute top-1 left-1 size-6 rounded-full bg-obsidian transition-transform ${live[i] ? "translate-x-6" : ""}`} /></button>
        </li>
      ))}</ul>
      <div className="rounded-xl border border-line bg-obsidian p-4 sm:p-5">
        <div aria-hidden className="grid grid-cols-7 gap-1.5 sm:gap-2">{DAYS.map((d, n) => (
          <div key={d} className="text-center text-sm text-muted">{d}<div className="mt-2 flex h-20 flex-col justify-end gap-1 rounded-lg bg-card p-1.5">{RULES.map((r, i) => r.on.includes(n) && <span key={i} className={`h-4 rounded transition-all duration-300 ${live[i] ? "bg-volt shadow-[0_0_14px_-3px_#d5ff36]" : "bg-lift"}`} />)}</div></div>
        ))}</div>
        <p aria-live="polite" className="mt-4 text-lg font-semibold">{times ? <>{times} {times === 1 ? "thing" : "things"} a week you <span className="text-volt">no longer have to remember.</span></> : "Everything is paused. It is all on you again."}</p>
      </div>
    </div>
  );
}
