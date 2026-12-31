"use client";

import { Check } from "lucide-react";
import { useState } from "react";

const STEPS = ["Work out line totals, GST and the grand total", "Create the PDF", "Create a spreadsheet with live formulas", "Add a task to follow up"];

/** Three counters. Two of them wait for a yes. The third never moves. */
export function ApproveDemo() {
  const [yes, setYes] = useState(false);
  const counts = [["Files made", yes ? 2 : 0], ["Tasks added", yes ? 1 : 0], ["Messages sent", 0]] as const;
  return (
    <div className="narrow:-mx-2 grid gap-px overflow-hidden rounded-2xl border border-line bg-line lg:grid-cols-12">
      <div className="bg-coal p-6 narrow:p-4 sm:p-10 lg:col-span-7">
        <p className="text-2xl font-semibold tracking-tight">Quotation for Ravi Traders</p>
        <ul className="mt-6">{STEPS.map((s, i) => <li key={s} className="flex items-center gap-4 border-t border-line py-4 text-lg"><span className={`grid size-7 shrink-0 place-items-center rounded-full border-2 transition-colors duration-300 ${yes ? "border-volt bg-volt text-obsidian" : "border-edge"}`} style={{ transitionDelay: yes ? `${i * 180}ms` : "0ms" }}>{yes && <Check className="size-4" strokeWidth={3.5} />}</span>{s}</li>)}</ul>
        <button onClick={() => setYes(!yes)} className={`btn btn-lg mt-6 w-full ${yes ? "btn-quiet" : "btn-main"}`}>{yes ? "Start again" : "Approve"}</button>
      </div>
      <dl className="grid grid-cols-3 gap-px lg:col-span-5 lg:grid-cols-1" aria-live="polite">{counts.map(([k, v], i) => (
        <div key={k} className={`flex flex-col-reverse justify-end p-5 narrow:p-3 transition-colors duration-500 sm:p-8 lg:flex-row lg:items-center lg:justify-between ${v ? "bg-volt text-obsidian" : "bg-obsidian"}`} style={{ transitionDelay: v ? `${360 + i * 180}ms` : "0ms" }}><dt className="text-base font-medium sm:text-xl">{k}</dt><dd className="figure text-6xl sm:text-8xl">{v}</dd></div>
      ))}</dl>
    </div>
  );
}
