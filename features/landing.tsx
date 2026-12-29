"use client";

import { Check, LoaderCircle, Plus, Volume2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRef, useState } from "react";
import { Saathi } from "@/components/brand";
import { api } from "@/lib/api";
import { LANGUAGES } from "@/lib/languages";

const PROBLEMS = [
  ["Repetitive paperwork", "A shop in Kochi writes the same quotation again, with one price changed.", "Keep the words, change the price, and get the PDF."],
  ["Unfinished tasks", "The exam is in six weeks. The timetable is still an idea.", "Say the exam date and your free hours. Each study day becomes a task."],
  ["Messages to write", "A payment is late, and the polite message is hard to start.", "Say what you want to tell them. You get a draft, and you send it."],
  ["Planning", "Sowing, weeding and harvest are all in one person’s head.", "List the activities and dates. Get a checklist for the season."],
  ["Language", "The form is in English. You think in Malayalam.", "Speak in Malayalam. The questions and the document come back in Malayalam."],
  ["Doing it twice", "Every Friday, someone counts what got done.", "Set it once. The report is waiting on Friday evening."],
];

/** Everyday friction as one list; opening a line shows how it gets lighter. */
export function Problems() {
  const [open, setOpen] = useState(0);
  return (
    <ul>
      {PROBLEMS.map(([name, pain, relief], i) => (
        <li key={name} className="border-t border-line last:border-b">
          <button className="flex w-full items-center justify-between gap-6 py-5 text-left" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}>
            <span className={`text-2xl font-semibold tracking-tight transition-colors sm:text-3xl ${open === i ? "text-chalk" : "text-muted hover:text-chalk"}`}>{name}</span>
            <Plus aria-hidden className={`size-7 shrink-0 transition-transform ${open === i ? "rotate-45 text-volt" : "text-muted"}`} />
          </button>
          <AnimatePresence initial={false}>
            {open === i && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <div className="grid gap-6 pb-8 text-lg sm:grid-cols-2"><p className="text-muted">{pain}</p><p className="border-l-2 border-volt pl-5">{relief}</p></div>
              </motion.div>
            )}
          </AnimatePresence>
        </li>
      ))}
    </ul>
  );
}

const show = (delay: number) => ({ initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { delay, duration: 0.5, ease: "easeOut" as const } });

/** The product in one picture, read left to right: words, proof, and the question that replaces a guess. */
export function HeroScene() {
  const fact = (label: string, value: React.ReactNode, note: string, found = true) => (
    <div className="grid grid-cols-[6rem_1fr] items-baseline gap-x-4 border-t border-line py-3.5"><dt className="text-muted">{label}</dt><dd>{value}<span className={`mt-0.5 block text-sm ${found ? "text-muted" : "text-warn"}`}>{note}</span></dd></div>
  );
  return (
    <figure className="overflow-hidden rounded-2xl border border-line bg-coal" aria-label="A spoken Malayalam request for twenty chairs. The customer, item and quantity are found in the words. The price is not, so SAKSHAM asks for it.">
      <div className="grid lg:grid-cols-[1fr_1fr_1.15fr]">
        <motion.div {...show(0.1)} className="flex flex-col p-6 sm:p-8 lg:border-r lg:border-line">
          <p className="h3">You say it</p>
          <p lang="ml" className="mt-6 text-2xl leading-[1.9] font-medium"><span className="proof">രവി ട്രേഡേഴ്സിന്</span> <span className="proof">20</span> <span className="proof">ഓഫീസ് കസേരകളുടെ</span> ക്വട്ടേഷൻ വേണം</p>
          <p className="mt-4 text-muted">“I need a quotation for 20 office chairs for Ravi Traders.”</p>
          <div className="mt-auto flex items-center gap-4 pt-8"><Saathi mood="listening" className="size-16" /><p className="text-sm text-muted">Heard in Malayalam</p></div>
        </motion.div>
        <motion.div {...show(0.45)} className="border-t border-line p-6 sm:p-8 lg:border-t-0 lg:border-r">
          <p className="h3">It proves each fact</p>
          <dl className="mt-6 border-b border-line">
            {fact("Customer", <span lang="ml" className="font-medium">രവി ട്രേഡേഴ്സ്</span>, "In your words")}
            {fact("Item", <span className="font-medium">Office chair</span>, "In your words")}
            {fact("Quantity", <span className="font-medium">20</span>, "In your words")}
            {fact("Price", <span className="inline-block h-6 w-24 rounded-md border-2 border-dashed border-edge align-middle" />, "You did not say one", false)}
          </dl>
        </motion.div>
        <motion.div {...show(0.8)} className="border-t border-line p-6 sm:p-8 lg:border-t-0">
          <p className="h3">It asks. It does not guess.</p>
          <div className="mt-6 rounded-xl bg-chalk p-5 text-obsidian sm:p-6">
            <div className="flex items-baseline justify-between"><p className="text-xl font-bold">Quotation</p><p lang="ml" className="font-semibold">രവി ട്രേഡേഴ്സ്</p></div>
            <table className="mt-4 w-full text-left tabular-nums"><thead className="border-b-2 border-obsidian text-sm"><tr><th className="pb-1">Item</th><th className="pb-1 text-right">Qty</th><th className="pb-1 text-right">Price each</th></tr></thead>
              <tbody><tr><td className="py-3">Office chair</td><td className="text-right">20</td><td className="py-3"><span className="ml-auto block w-20 rounded-md border-2 border-dashed border-moss text-center font-bold text-moss">?</span></td></tr></tbody></table>
          </div>
          <motion.p {...show(1.3)} className="mt-4 ml-auto w-fit rounded-xl rounded-br-none bg-volt px-5 py-3 text-lg font-semibold text-obsidian"><span lang="ml">ഒരു കസേരയുടെ വില എത്രയാണ്?</span><span className="block text-sm font-normal">What is the price of one chair?</span></motion.p>
        </motion.div>
      </div>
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
  const [n, setN] = useState(1); // open on the gap, which is the point of the story
  const known = n >= 2;
  const cell = (v: string) => known ? <span className="rise inline-block">{v}</span> : <span className={`inline-block h-6 w-20 rounded-md border-2 border-dashed align-middle ${n === 1 ? "border-moss bg-volt" : "border-obsidian/40"}`} aria-label="missing" />;
  return (
    <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-x-12">
      <ol className="lg:col-span-5">{SCENES.map(([title, text], i) => (
        <li key={title}><button onClick={() => setN(i)} aria-current={n === i ? "step" : undefined} className={`w-full border-l-2 py-3.5 pl-6 text-left transition-colors ${n === i ? "border-volt" : "border-line text-muted hover:border-muted"}`}><span className="h3 block">{title}</span>{n === i && <span className="rise mt-1 block text-soft">{text}</span>}</button></li>
      ))}</ol>
      <div className="rounded-2xl bg-chalk p-6 text-obsidian sm:p-10 lg:col-span-7" aria-live="polite">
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
    <div className="grid gap-8 lg:grid-cols-12 lg:gap-x-12">
      <div className="grid grid-cols-2 content-start gap-2 sm:grid-cols-3 lg:col-span-7">{LANGUAGES.map(([c, n, en]) => <button key={c} lang={c.slice(0, 2)} aria-label={en} aria-pressed={code === c} onClick={() => void play(c)} className={`min-h-16 rounded-lg border border-obsidian/40 px-4 text-left text-xl font-semibold transition-colors ${code === c ? "bg-obsidian text-chalk" : "hover:bg-obsidian/10"}`}>{n}</button>)}</div>
      <div className="min-h-56 rounded-2xl bg-obsidian p-6 text-chalk sm:p-8 lg:col-span-5" aria-live="polite">
        {!code ? <p className="text-lg text-muted">The greeting appears here.</p> : (
          <><p className="flex min-h-8 items-center gap-2 text-muted">{state.busy ? <LoaderCircle className="size-5 animate-spin" /> : <Volume2 className="size-5" />}{state.busy ? "Asking Sarvam" : "Mayura and Bulbul"}</p>
            <p className="mt-2 text-2xl leading-relaxed">{state.text}</p>{state.error && <p className="mt-2 text-warn">{state.error}</p>}</>
        )}
      </div>
    </div>
  );
}
