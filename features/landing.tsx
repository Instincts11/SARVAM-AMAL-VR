"use client";

import { Check, LoaderCircle, Volume2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Logo, Saathi } from "@/components/brand";
import { api } from "@/lib/api";
import { LANGUAGES } from "@/lib/languages";

export function LandingHeader() {
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const on = () => setSolid(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={`fixed inset-x-0 top-0 z-40 transition-colors ${solid ? "border-b border-line bg-obsidian/95 backdrop-blur" : ""}`}>
      <div className="mx-auto flex max-w-[92rem] items-center gap-6 px-5 py-3">
        <a href="#top" aria-label="SAKSHAM home"><Logo /></a>
        <nav aria-label="Main" className="ml-auto hidden gap-6 md:flex">{[["#product", "Product"], ["#how", "How it works"], ["#uses", "Use cases"], ["#languages", "Languages"]].map(([h, l]) => <a key={h} href={h} className="py-2 hover:text-volt">{l}</a>)}</nav>
        <Link href="/sign-in" className="ml-auto py-2 hover:text-volt md:ml-0">Sign in</Link>
        <Link href="/workspace" className="btn btn-main hidden sm:inline-flex">Get started</Link>
      </div>
    </header>
  );
}

const PROBLEMS = [
  ["Repetitive paperwork", "A shop in Kochi writes the same quotation again, with one price changed.", "Keep the words, change the price, and get the PDF."],
  ["Unfinished tasks", "The exam is in six weeks. The timetable is still an idea.", "Say the exam date and your free hours. Each study day becomes a task."],
  ["Messages to write", "A payment is late, and the polite message is hard to start.", "Say what you want to tell them. You get a draft, and you send it."],
  ["Planning", "Sowing, weeding and harvest are all in one person’s head.", "List the activities and dates. Get a checklist for the season."],
  ["Language", "The form is in English. You think in Malayalam.", "Speak in Malayalam. The questions and the document come back in Malayalam."],
  ["Doing it twice", "Every Friday, someone counts what got done.", "Set it once. The report is waiting on Friday evening."],
];

/** Everyday friction as one long list; opening a line shows how it gets lighter. */
export function Problems() {
  const [open, setOpen] = useState(0);
  return (
    <ul className="mt-12">
      {PROBLEMS.map(([name, pain, relief], i) => (
        <li key={name} className="border-t border-line last:border-b">
          <button className="flex w-full items-center justify-between gap-6 py-4 text-left" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}>
            <span className={`text-3xl font-bold transition-colors sm:text-5xl ${open === i ? "text-chalk" : "text-edge hover:text-muted"}`}>{name}</span>
            <span aria-hidden className={`text-4xl transition-transform ${open === i ? "rotate-45 text-volt" : "text-edge"}`}>+</span>
          </button>
          <AnimatePresence initial={false}>
            {open === i && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <div className="grid gap-6 pb-8 text-xl sm:grid-cols-2 lg:ml-[20%]"><p className="text-muted">{pain}</p><p className="border-l-2 border-volt pl-5">{relief}</p></div>
              </motion.div>
            )}
          </AnimatePresence>
        </li>
      ))}
    </ul>
  );
}

const show = (delay: number) => ({ initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 }, transition: { delay, duration: 0.45, ease: "easeOut" as const } });
const line = (delay: number) => ({ initial: { pathLength: 0 }, animate: { pathLength: 1 }, transition: { delay, duration: 0.7 } });

/** The product in one picture: words become proven facts, and the unproven one becomes a question. */
export function HeroScene() {
  return (
    <figure className="relative w-full" aria-label="A spoken Malayalam request for twenty chairs becomes a quotation. The missing price is asked for, not guessed.">
      <motion.div {...show(0.1)} className="flex items-end gap-3">
        <Saathi mood="listening" className="size-20 shrink-0 sm:size-24" />
        <p lang="ml" className="rounded-2xl rounded-bl-none border border-line bg-lift px-5 py-4 text-xl leading-loose sm:text-2xl sm:leading-loose"><span className="proof">രവി ട്രേഡേഴ്സിന്</span> <span className="proof">20 ഓഫീസ് കസേരകളുടെ</span> ക്വട്ടേഷൻ വേണം</p>
      </motion.div>
      <svg viewBox="0 0 400 70" className="h-14 w-full" fill="none" stroke="#D5FF36" strokeWidth="2" aria-hidden="true" preserveAspectRatio="none">
        <motion.path {...line(0.5)} d="M150 0C150 40 330 25 330 70" vectorEffect="non-scaling-stroke" />
        <motion.path {...line(0.7)} d="M300 0C300 40 235 25 235 70" vectorEffect="non-scaling-stroke" />
      </svg>
      <motion.div {...show(0.9)} className="rounded-2xl bg-chalk p-6 pb-16 text-obsidian shadow-2xl shadow-black/60 sm:p-9 sm:pb-16">
        <div className="flex items-baseline justify-between"><p className="display text-2xl sm:text-3xl">Quotation</p><p lang="ml" className="text-lg font-semibold">രവി ട്രേഡേഴ്സ്</p></div>
        <table className="mt-6 w-full text-left text-lg tabular-nums"><thead className="border-b-2 border-obsidian text-base"><tr><th>Item</th><th className="text-right">Qty</th><th className="text-right">Price each</th></tr></thead>
          <tbody><tr><td className="py-3">Office chair</td><td className="text-right">20</td><td className="py-3 pl-4"><span className="ml-auto block w-24 rounded-md border-2 border-dashed border-moss py-0.5 text-center font-bold text-moss">?</span></td></tr></tbody></table>
      </motion.div>
      <motion.figcaption {...show(1.5)} className="relative z-10 -mt-10 mr-4 ml-auto w-fit rounded-2xl rounded-br-none bg-volt px-6 py-4 text-xl font-semibold text-obsidian shadow-lg shadow-black/40"><span lang="ml">ഒരു കസേരയുടെ വില എത്രയാണ്?</span><span className="block text-base font-normal">What is the price of one chair?</span></motion.figcaption>
    </figure>
  );
}

const SCENES = [
  ["You ask", "“Make a quotation for twenty office chairs.”"],
  ["It finds the gap", "Twenty chairs is clear. The price and the customer are not, so SAKSHAM asks."],
  ["You answer", "₹4,500 each, for Ravi Traders, with 18% GST."],
  ["You approve", "The total is worked out in code, not by a language model, and shown before anything is made."],
  ["It is checked", "The finished PDF is opened again, and the prices and total are looked up inside it."],
];

export function Walkthrough() {
  const [n, setN] = useState(0);
  const known = n >= 2;
  const cell = (v: string) => known ? <span className="rise inline-block">{v}</span> : <span className={`inline-block h-6 w-20 rounded-md border-2 border-dashed align-middle ${n === 1 ? "border-moss bg-volt" : "border-obsidian/40"}`} aria-label="missing" />;
  return (
    <div className="grid items-start gap-10 lg:grid-cols-[1fr_1.25fr]">
      <ol>{SCENES.map(([title, text], i) => (
        <li key={title}><button onClick={() => setN(i)} aria-current={n === i ? "step" : undefined} className={`w-full border-l-4 py-3 pl-5 text-left transition-colors ${n === i ? "border-volt" : "border-line text-muted hover:border-muted"}`}><span className="block text-xl font-semibold">{title}</span>{n === i && <span className="rise block text-lg">{text}</span>}</button></li>
      ))}</ol>
      <div className="rounded-xl bg-chalk p-6 text-obsidian shadow-xl shadow-black/40 sm:p-8" aria-live="polite">
        <p className="text-2xl font-bold">Quotation</p>
        <p className="mt-2">Customer: {cell("Ravi Traders")}</p>
        <table className="mt-4 w-full text-left tabular-nums"><thead className="border-b-2 border-obsidian"><tr><th>Item</th><th className="text-right">Qty</th><th className="text-right">Each</th><th className="text-right">Amount</th></tr></thead>
          <tbody className="border-b border-obsidian/20"><tr><td className="py-3">Office chair</td><td className="text-right">20</td><td className="text-right">{cell("₹4,500")}</td><td className="text-right">{cell("₹90,000")}</td></tr></tbody></table>
        <dl className="mt-3 ml-auto grid w-56 grid-cols-2 gap-y-1 text-right tabular-nums"><dt>GST 18%</dt><dd>{cell("₹16,200")}</dd><dt className="font-bold">Total</dt><dd className="font-bold">{cell("₹1,06,200")}</dd></dl>
        <div className="mt-6 min-h-12">{n === 3 && <span className="rise btn bg-obsidian text-chalk">Waiting for your approval</span>}{n === 4 && <p className="rise flex items-center gap-2 font-semibold text-moss"><Check className="size-5" />Opened, intact, and the total matches</p>}</div>
      </div>
    </div>
  );
}

export function LanguageDemo() {
  const [code, setCode] = useState<string>("");
  const [state, setState] = useState<{ text: string; error: string; busy: boolean }>({ text: "", error: "", busy: false });
  const audio = useRef<HTMLAudioElement | null>(null);
  const turn = useRef(0);
  const play = async (c: string) => {
    const mine = ++turn.current;
    audio.current?.pause();
    setCode(c);
    setState({ text: "", error: "", busy: true });
    try {
      const { text } = await api.get<{ text: string }>(`/public/demo/${c}`);
      if (mine !== turn.current) return;
      setState({ text, error: "", busy: true });
      const sound = await api.get<Blob>(`/public/demo/${c}/audio`);
      if (mine !== turn.current) return;
      audio.current = new Audio(URL.createObjectURL(sound));
      await audio.current.play();
      setState({ text, error: "", busy: false });
    } catch (e) {
      if (mine === turn.current) setState((s) => ({ ...s, error: (e as Error).message, busy: false }));
    }
  };
  return (
    <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr]">
      <div className="flex flex-wrap content-start gap-2">{LANGUAGES.map(([c, n, en]) => <button key={c} lang={c.slice(0, 2)} aria-label={en} aria-pressed={code === c} onClick={() => void play(c)} className={`min-h-14 rounded-lg border-2 border-obsidian px-5 text-2xl font-semibold transition-colors ${code === c ? "bg-obsidian text-chalk" : "hover:bg-obsidian/10"}`}>{n}</button>)}</div>
      <div className="min-h-44 rounded-xl bg-obsidian p-6 text-chalk" aria-live="polite">
        {!code ? <p className="text-lg text-muted">The greeting appears here.</p> : (
          <><p className="flex min-h-8 items-center gap-2 text-muted">{state.busy ? <LoaderCircle className="size-5 animate-spin" /> : <Volume2 className="size-5" />}{state.busy ? "Asking Sarvam" : "Mayura and Bulbul"}</p>
            <p className="mt-2 text-2xl leading-relaxed">{state.text}</p>{state.error && <p className="mt-2 text-warn">{state.error}</p>}</>
        )}
      </div>
    </div>
  );
}
