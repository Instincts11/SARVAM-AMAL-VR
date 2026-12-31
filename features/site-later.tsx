"use client";

import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Artefact } from "@/features/site-artefacts";
import { jobOf, startWith } from "@/lib/content";

/** Things people put off, and the sentence that gets each one done. */
const LATER = [
  { put: "I’ll send that quotation tonight.", say: "Make a quotation for twenty office chairs", job: "quotation" },
  { put: "I’ll start studying on Monday.", say: "Create a realistic study schedule for my exams", job: "study_plan" },
  { put: "I’ll type up the minutes later.", say: "Summarise my meeting notes and list the follow-ups", job: "meeting_summary" },
  { put: "I’ll ask about that payment soon.", say: "Draft a follow-up message to a customer", job: "message_draft" },
  { put: "I’ll plan the season next week.", say: "Organise my work for this season", job: "action_plan" },
];

export function Later() {
  const [n, setN] = useState(0);
  const { say, job } = LATER[n];
  return (
    <div className="mt-10 grid items-center gap-x-14 gap-y-10 lg:mt-7 lg:grid-cols-12">
      <ul className="border-b border-line lg:col-span-5">{LATER.map((x, i) => (
        <li key={x.job} className="border-t border-line"><button aria-pressed={i === n} onClick={() => setN(i)} className="group flex w-full items-center gap-4 py-4 text-left text-xl font-semibold tracking-tight text-muted transition-colors hover:text-chalk aria-pressed:text-chalk sm:text-2xl lg:py-[1.15rem]">
          <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full border-2 border-edge text-transparent transition-colors group-aria-pressed:border-volt group-aria-pressed:bg-volt group-aria-pressed:text-obsidian"><Check className="size-4" strokeWidth={3.5} /></span>
          <span className="bg-[linear-gradient(var(--color-volt),var(--color-volt))] bg-[length:0%_2px] bg-[position:0_58%] bg-no-repeat transition-[background-size] duration-500 group-aria-pressed:bg-[length:100%_2px]">{x.put}</span></button></li>
      ))}</ul>
      <div className="grid gap-x-8 gap-y-7 rounded-2xl border border-volt/40 bg-[linear-gradient(160deg,#24261f,#10110e_80%)] p-5 narrow:-mx-2 narrow:p-3 sm:p-7 lg:col-span-7 lg:min-h-[31rem] lg:grid-cols-[1fr_1.35fr] lg:items-center" aria-live="polite">
        <div key={`t${job}`} className="rise narrow:px-1"><p className="text-soft">Say this instead</p><p className="mt-2 text-2xl leading-tight font-semibold tracking-tight">“{say}”</p>
          <p className="mt-7 text-soft">You get</p><ul className="mt-2 space-y-2">{jobOf(job)!.get.map((g) => <li key={g} className="flex gap-2.5 leading-snug"><Check aria-hidden className="mt-0.5 size-4 shrink-0 text-volt" strokeWidth={3} />{g}</li>)}</ul>
          <Link href={startWith(say)} className="btn btn-main mt-7">Do it now<ArrowRight className="size-4" /></Link></div>
        <Artefact key={job} job={job} className="rise narrow:p-3.5 text-[0.85rem] sm:!p-6 [&_.text-3xl]:text-2xl [&_.text-4xl]:text-3xl [&_.text-lg]:text-base" />
      </div>
    </div>
  );
}
