"use client";

import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { JOBS, startWith } from "@/lib/content";
import { Artefact } from "./site-artefacts";

const STORY = [
  ["You say it once", "“Make a quotation for twenty office chairs.” That is all. No form, no template, no special words."],
  ["It notices what you left out", "The chairs and the number are in your sentence. The price and the customer are not. An ordinary assistant might fill them in. SAKSHAM leaves the space empty."],
  ["It asks, and you answer", "₹4,500 each, for Ravi Traders, with 18% GST. The questions come in your language, by text or read aloud."],
  ["You see the total first", "Ordinary code works out the tax and the total. A language model never does the maths. Nothing is made until you approve."],
  ["It checks its own work", "The finished PDF is opened again. Your price and the total are looked up inside it, and only then is the job marked done."],
];

function Sheet({ n }: { n: number }) {
  const known = n >= 2;
  const gap = (v: string, w: string) => known ? <span className="rise inline-block">{v}</span> : <span className={`gap-mark h-7 ${w} ${n === 1 ? "bg-volt" : ""}`} />;
  return (
    <div className="paper w-full max-w-[44rem] p-6 shadow-[0_40px_80px_-40px_rgb(16_17_14/0.55)] sm:p-12">
      <div className="flex items-baseline justify-between gap-4"><p className="text-3xl font-bold tracking-tight sm:text-5xl">Quotation</p><p className="text-right sm:text-lg">For {gap("Ravi Traders", "w-24")}</p></div>
      <table className="mt-8 w-full text-left sm:mt-12 sm:text-lg"><thead className="border-b-2 border-obsidian text-sm sm:text-base"><tr><th className="pb-2">Item</th><th className="pb-2 text-right">Qty</th><th className="pb-2 text-right">Each</th><th className="pb-2 text-right">Amount</th></tr></thead>
        <tbody className="border-b border-obsidian/20"><tr><td className="py-4">Office chair</td><td className="text-right">20</td><td className="text-right">{gap("₹4,500", "w-14 sm:w-20")}</td><td className="text-right">{gap("₹90,000", "w-16 sm:w-24")}</td></tr></tbody></table>
      <dl className="mt-5 ml-auto grid max-w-80 grid-cols-2 items-baseline gap-y-2 text-right"><dt>GST 18%</dt><dd>{gap("₹16,200", "w-24")}</dd><dt className="text-lg font-bold">Total</dt><dd className="figure text-3xl sm:text-4xl">{gap("₹1,06,200", "w-28")}</dd></dl>
      <div className="mt-8 flex min-h-14 items-center border-t border-obsidian/20 pt-5 text-lg font-semibold sm:mt-10">
        {n === 0 && <p className="text-[#55584c]">Listening to your request</p>}
        {n === 1 && <p className="rise text-moss">Five gaps. No guesses.</p>}
        {n === 2 && <p className="rise text-moss">Every figure now comes from you</p>}
        {n === 3 && <p className="rise w-full rounded-lg bg-obsidian px-5 py-3 text-center text-volt">Waiting for your approval</p>}
        {n === 4 && <p className="rise flex items-center gap-2 text-moss"><Check className="size-6" strokeWidth={3} />Opened, intact, and the total matches</p>}
      </div>
    </div>
  );
}

/** The page stays still while the story scrolls past it. On a phone each step carries its own copy. */
export function Story() {
  const [n, setN] = useState(0);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const steps = [...list.current!.children];
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setN(steps.indexOf(e.target))), { rootMargin: "-50% 0px -50% 0px" });
    steps.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, []);
  return (
    <div className="grid gap-x-16 lg:grid-cols-12">
      <ol ref={list} className="lg:col-span-5">{STORY.map(([title, text], i) => (
        <li key={title} className={`flex flex-col justify-center py-12 transition-opacity duration-500 lg:min-h-[82vh] lg:py-0 ${n === i ? "" : "lg:opacity-60"}`}>
          <h3 className="hy">{title}</h3><p className="mt-5 max-w-md text-lg text-dim sm:text-xl">{text}</p>
          <div aria-hidden className="mt-8 lg:hidden"><Sheet n={i} /></div>
        </li>
      ))}</ol>
      <div aria-hidden className="hidden lg:col-span-7 lg:block"><div className="sticky top-0 flex h-screen items-center justify-end"><Sheet n={n} /></div></div>
    </div>
  );
}

/** Ten jobs as an index. Point at one, or tab to it, and see what it leaves on your desk. */
export function JobIndex() {
  const [on, setOn] = useState(0);
  const job = JOBS[on];
  return (
    <div className="grid gap-x-16 lg:grid-cols-12">
      <ul className="border-b border-rule lg:col-span-7">{JOBS.map((j, i) => (
        <li key={j.key} className="border-t border-rule">
          <Link href={startWith(j.ask)} onMouseEnter={() => setOn(i)} onFocus={() => setOn(i)} className={`group block py-5 transition-[padding,color] duration-300 lg:py-4 ${on === i ? "lg:pl-6 lg:text-volt" : "lg:text-dim"}`}>
            <span className="flex items-center justify-between gap-6"><span className="hy">{j.name}</span><ArrowRight aria-hidden className={`size-7 shrink-0 transition duration-300 lg:size-9 ${on === i ? "" : "lg:-translate-x-4 lg:opacity-0"}`} /></span>
            <span className="mt-1 block text-lg text-dim lg:hidden">{j.get.join(". ")}.</span>
          </Link>
        </li>
      ))}</ul>
      <div className="hidden lg:col-span-5 lg:block"><div className="sticky top-28 flex min-h-[40rem] flex-col">
        <div key={job.key} className="rise"><Artefact job={job.key} /><p className="mt-7 text-lg text-dim">{job.about}</p></div>
      </div></div>
    </div>
  );
}
