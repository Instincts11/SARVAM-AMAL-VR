"use client";

import { ArrowRight, Check, Mic } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { STAGES } from "@/lib/content";

const row = "flex items-center justify-between gap-4 border-b border-line py-3.5";
const VOICE = [18, 34, 62, 40, 78, 96, 58, 84, 44, 70, 30, 52, 88, 64, 36, 74, 48, 26, 56, 38, 20, 12];
/** One request, twenty office chairs, seen at each stage. */
const SCENES: ReactNode[] = [
  <div key="ask"><div className="flex h-28 items-center gap-1.5">{VOICE.map((h, i) => <span key={i} className="wave-bar flex-1 rounded-full bg-volt" style={{ height: `${h}%`, animationDelay: `${(i % 7) * -0.2}s` }} />)}<span className="ml-4 grid size-14 shrink-0 place-items-center rounded-full bg-volt text-obsidian"><Mic className="size-6" /></span></div><p className="mt-8 text-2xl font-semibold tracking-tight sm:text-3xl">“A quotation for twenty office chairs”</p></div>,
  <div key="understand"><p className="text-3xl leading-[1.7] font-semibold tracking-tight sm:text-4xl sm:leading-[1.7]">“A <mark className="rounded bg-volt px-1.5 text-obsidian">quotation</mark> for <mark className="rounded bg-volt px-1.5 text-obsidian">twenty</mark> <mark className="rounded bg-volt px-1.5 text-obsidian">office chairs</mark>”</p><p className="mt-6 text-lg text-soft">Job, quantity and item, each found in your own words.</p></div>,
  <div key="clarify" className="space-y-4 text-xl font-semibold sm:text-2xl"><p className="w-fit rounded-2xl rounded-bl-none border border-volt/50 bg-obsidian px-6 py-4">What is the price of one chair?</p><p className="ml-auto w-fit rounded-2xl rounded-br-none bg-volt px-6 py-4 text-obsidian">₹4,500</p></div>,
  <dl key="plan" className="text-lg sm:text-xl">{[["20 chairs at ₹4,500", "₹90,000"], ["GST 18%", "₹16,200"], ["Total", "₹1,06,200"]].map(([k, v]) => <div key={k} className={`${row} last:border-0 last:text-2xl last:font-bold last:text-volt sm:last:text-3xl`}><dt>{k}</dt><dd className="tabular-nums">{v}</dd></div>)}</dl>,
  <ul key="execute" className="space-y-6 text-lg sm:text-xl">{[["Work out the totals", 100], ["Create the PDF", 100], ["Create the spreadsheet", 45]].map(([k, v]) => <li key={k}><span className="flex justify-between"><span>{k}</span><span className="text-soft">{v === 100 ? "Done" : "Working"}</span></span><span className="mt-3 block h-2 rounded-full bg-line"><span className="block h-2 rounded-full bg-volt" style={{ width: `${v}%` }} /></span></li>)}</ul>,
  <ul key="verify" className="text-lg sm:text-xl">{["The PDF opens", "Every price is inside it", "The total matches, worked out a second way"].map((k) => <li key={k} className={`${row} !justify-start last:border-0`}><span className="grid size-8 shrink-0 place-items-center rounded-full bg-volt text-obsidian"><Check className="size-4" strokeWidth={4} /></span>{k}</li>)}</ul>,
];

/** The six stages as one line you can walk along. It moves by itself until you choose a stage. */
export function StageWalk() {
  const [now, setNow] = useState(0);
  const [auto, setAuto] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const held = useRef(false);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const view = new IntersectionObserver(([e]) => setAuto(e.isIntersecting && !held.current), { threshold: 0.4 });
    view.observe(box.current!);
    return () => view.disconnect();
  }, []);
  useEffect(() => {
    if (!auto) return;
    const timer = setTimeout(() => setNow((n) => (n + 1) % STAGES.length), 3800);
    return () => clearTimeout(timer);
  }, [auto, now]);
  const choose = (n: number) => { held.current = true; setAuto(false); setNow(n); };
  const keys = (e: KeyboardEvent) => {
    const to = { ArrowRight: now + 1, ArrowDown: now + 1, ArrowLeft: now - 1, ArrowUp: now - 1, Home: 0, End: 5 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const n = (to + STAGES.length) % STAGES.length;
    choose(n);
    tabs.current[n]?.focus();
  };
  return (
    <div ref={box} className="mt-12 lg:mt-16" onPointerEnter={() => setAuto(false)} onPointerLeave={(e) => e.pointerType === "mouse" && !held.current && setAuto(!window.matchMedia("(prefers-reduced-motion: reduce)").matches)}>
      <div className="relative">
        <span aria-hidden className="absolute top-6 right-[8.33%] left-[8.33%] h-[3px] -translate-y-1/2 rounded-full bg-line"><span className="block h-full rounded-full bg-volt shadow-[0_0_14px_#d5ff36] transition-[width] duration-700" style={{ width: `${now * 20}%` }} /></span>
        <div role="tablist" aria-label="The six stages" className="relative grid grid-cols-6" onKeyDown={keys}>{STAGES.map((s, i) => (
          <button key={s.name} ref={(el) => { tabs.current[i] = el; }} role="tab" id={`stage-${i}`} aria-label={s.name} aria-selected={i === now} aria-controls="stage-panel" tabIndex={i === now ? 0 : -1} onClick={() => choose(i)} className="group flex flex-col items-center gap-3">
            <span className={`grid size-12 place-items-center rounded-full border-[3px] text-lg font-bold transition duration-500 ${i === now ? "scale-110 border-volt bg-volt text-obsidian shadow-[0_0_30px_-2px_#d5ff36]" : i < now ? "border-volt bg-obsidian text-volt" : "border-line bg-obsidian text-muted group-hover:border-edge group-hover:text-chalk"}`}>{i < now ? <Check className="size-5" strokeWidth={3.5} /> : i + 1}</span>
            <span className={`hidden text-lg font-semibold tracking-tight transition-colors sm:block ${i === now ? "text-volt" : "text-soft group-hover:text-chalk"}`}>{s.name}</span>
          </button>))}</div>
      </div>
      <div role="tabpanel" id="stage-panel" aria-labelledby={`stage-${now}`} className="mt-10 grid overflow-hidden rounded-2xl border border-volt/40 lg:min-h-[25rem] lg:grid-cols-2">
        <div key={`t${now}`} className="rise flex flex-col bg-volt p-7 text-obsidian sm:p-10 lg:p-12"><h3 className="display text-6xl sm:text-7xl">{STAGES[now].name}</h3><p className="mt-5 text-2xl leading-tight font-semibold tracking-tight">{STAGES[now].short}</p><p className="mt-4 max-w-lg text-lg text-[#3a4500] lg:mt-auto lg:pt-6">{STAGES[now].long}</p></div>
        <div key={`s${now}`} className="rise flex min-h-72 flex-col justify-center bg-card p-7 sm:p-10 lg:p-12">{SCENES[now]}</div>
      </div>
      <Link href="/how-it-works" className="group mt-8 inline-flex min-h-11 items-center gap-2 text-lg font-semibold text-volt">See each stage in detail<ArrowRight className="size-5 transition-transform group-hover:translate-x-1" /></Link>
    </div>
  );
}
