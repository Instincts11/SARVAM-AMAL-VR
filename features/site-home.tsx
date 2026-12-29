"use client";

import { ArrowRight, AudioLines, BellRing, CalendarCheck, Check, CircleCheck, FileText, Languages, Mic, Play, Send } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Mark } from "@/components/brand";
import { startWith } from "@/lib/content";

const NEEDS = ["ഒരു കസേരയുടെ വില എത്രയാണ്?", "GST എത്ര ശതമാനമാണ്?", "ഡെലിവറി ചാർജ് ഉണ്ടോ?"];
const MADE = [
  { icon: FileText, name: "Quotation.pdf", note: "Made and checked" },
  { icon: CalendarCheck, name: "Task created", note: "Follow up on Friday" },
  { icon: BellRing, name: "Reminder set", note: "Monday, 10 am" },
];
/** The demo appears one line at a time. At the last step everything is shown, which is also how the page loads. */
const END = 8;

/** The top of the home page. “Watch demo” replays the example; the box underneath opens the real product. */
export function Hero() {
  const router = useRouter();
  const [step, setStep] = useState(END);
  const [ask, setAsk] = useState("");
  useEffect(() => {
    if (step >= END) return;
    const timer = setTimeout(() => setStep(step + 1), step === 1 ? 1100 : 650);
    return () => clearTimeout(timer);
  }, [step]);
  const at = (n: number) => `transition duration-500 ${step >= n ? "" : "translate-y-2 opacity-0"}`;
  return (
    <div className="wrap relative grid items-center gap-x-10 gap-y-14 pt-28 pb-24 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] lg:pt-32 lg:pb-36 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1.05fr)_17rem] xl:gap-x-0">
      <div className="xl:pr-12">
        <p className="inline-flex items-center gap-2.5 rounded-full border border-volt/40 bg-coal px-4 py-1.5 text-sm font-semibold tracking-wide">AI WORKFORCE FOR INDIA
          <svg aria-hidden viewBox="0 0 24 16" className="h-3.5 rounded-[2px]"><path fill="#ff9933" d="M0 0h24v5.4H0z" /><path fill="#fff" d="M0 5.3h24v5.4H0z" /><path fill="#138808" d="M0 10.6h24V16H0z" /><circle cx="12" cy="8" r="2" fill="none" stroke="#000080" strokeWidth=".7" /></svg></p>
        <h1 className="display mt-6 text-[clamp(2.9rem,5.4vw,5.5rem)]">Your Personal <span className="block text-volt">AI Workforce.</span></h1>
        <p className="mt-6 max-w-xl text-lg text-soft sm:text-xl">Tell SAKSHAM what you need to get done. It understands, clarifies, plans, executes and verifies, in your language.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/workspace" className="btn btn-main btn-lg">Get started free<ArrowRight className="size-5" /></Link>
          <button onClick={() => setStep(0)} className="btn btn-lg border border-volt/50 bg-obsidian hover:bg-lift">Watch demo<Play className="size-4 fill-volt text-volt" /></button>
        </div>
        <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-3 text-[0.95rem] text-soft">{["Multilingual", "Voice first", "Task execution", "Real deliverables"].map((x) => <li key={x} className="flex items-center gap-1.5"><CircleCheck aria-hidden className="size-4 text-volt" />{x}</li>)}</ul>
      </div>

      <div className="[perspective:1400px]">
        <div className="rounded-2xl border-2 border-volt bg-obsidian p-4 shadow-[0_0_60px_-8px_rgb(213_255_54/0.45),inset_0_0_40px_-20px_rgb(213_255_54/0.6)] sm:p-6 lg:[transform:rotateY(-9deg)_rotateX(2deg)_skewY(-1.5deg)]">
          <p className="flex items-center gap-3"><span className="display text-lg">SAKSHAM</span><span className="text-sm text-muted">Example</span></p>
          <div aria-live="polite">
            <div className={`mt-5 ml-auto w-fit max-w-[95%] rounded-xl rounded-br-none border border-line bg-lift p-3.5 ${at(1)}`}><p lang="ml" className="flex items-center gap-3 font-medium"><AudioLines aria-hidden className="size-7 shrink-0 text-volt" />എനിക്ക് 20 കസേരകൾക്ക് ഒരു quotation വേണം.</p><p className="mt-1 text-right text-sm text-volt">Malayalam</p></div>
            <div className={`mt-4 flex gap-3 ${at(2)}`}><span className="grid size-10 shrink-0 place-items-center rounded-full border border-volt/60"><Mark className="size-6 text-volt" /></span>
              <div lang="ml" className="min-w-0 flex-1 rounded-xl rounded-tl-none border border-line bg-card p-4"><p>ശരി! Quotation തയ്യാറാക്കാം. ചില വിവരങ്ങൾ വേണം:</p>
                <ul className="mt-3 space-y-2">{NEEDS.map((n, i) => <li key={n} className={`flex items-center gap-2.5 ${at(3 + i)}`}><span aria-hidden className="grid size-5 shrink-0 place-items-center rounded border border-volt text-volt"><Check className="size-3.5" strokeWidth={3} /></span>{n}</li>)}</ul></div></div>
          </div>
          <form className="mt-5 flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); router.push(ask.trim() ? startWith(ask.trim()) : "/workspace"); }}>
            <Link href="/workspace" aria-label="Speak in the workspace" className="grid size-11 shrink-0 place-items-center rounded-full border border-volt/50 text-volt transition-colors hover:bg-volt hover:text-obsidian"><Mic className="size-5" /></Link>
            <div className="flex min-w-0 flex-1 items-center rounded-full border border-volt/40 pl-5 focus-within:border-volt"><input value={ask} onChange={(e) => setAsk(e.target.value)} maxLength={500} aria-label="What do you need to get done?" placeholder="Ask in any language" className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted" />
              <button aria-label="Start this task" className="grid size-12 shrink-0 place-items-center rounded-full bg-volt text-obsidian transition-colors hover:bg-volt-deep"><Send className="size-5" /></button></div>
          </form>
        </div>
      </div>

      <div className="relative lg:col-span-2 xl:col-span-1 xl:pl-16">
        <svg aria-hidden viewBox="0 0 60 330" className="absolute inset-y-0 left-0 hidden h-full w-16 overflow-visible drop-shadow-[0_0_6px_#d5ff36] xl:block" fill="none" stroke="#d5ff36" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          {["M2 130C34 130 22 55 54 55M46 48l8 7-8 7", "M2 165H54M46 158l8 7-8 7", "M2 205C34 205 22 275 54 275M46 268l8 7-8 7"].map((d, i) => <path key={d} d={d} className={`transition-opacity duration-500 ${step >= 6 + i ? "" : "opacity-0"}`} />)}
        </svg>
        <ul className="grid gap-3 sm:grid-cols-3 xl:h-[20.625rem] xl:grid-cols-1 xl:gap-0">{MADE.map((m, i) => <li key={m.name} className={`flex items-center ${at(6 + i)}`}><div className="glow-card flex w-full items-center gap-4 p-4"><m.icon aria-hidden className="size-7 shrink-0 text-volt" strokeWidth={1.7} /><p className="leading-snug"><span className="block font-semibold">{m.name}</span><span className="text-sm text-soft">{m.note}</span></p></div></li>)}</ul>
      </div>
    </div>
  );
}

const PHRASES = [
  ["en", "English", "English", "Can you help me?"], ["ml", "മലയാളം", "Malayalam", "എന്നെ സഹായിക്കാമോ?"], ["hi", "हिन्दी", "Hindi", "क्या आप मेरी मदद कर सकते हैं?"],
  ["ta", "தமிழ்", "Tamil", "எனக்கு உதவ முடியுமா?"], ["te", "తెలుగు", "Telugu", "నాకు సహాయం చేయగలరా?"],
] as const;

export function SpeakBand() {
  const [n, setN] = useState(1);
  const [code, , , say] = PHRASES[n];
  return (
    <>
      <div className="lg:justify-self-center"><Link href={startWith(say)} className="flex min-h-16 items-center gap-4 rounded-full border border-volt/60 bg-obsidian/80 px-7 text-lg font-medium shadow-[0_0_40px_-12px_#d5ff36] transition-colors hover:border-volt hover:bg-lift"><Mic aria-hidden className="size-6 shrink-0 text-volt" /><span lang={code}>{say}</span></Link></div>
      <div role="group" aria-label="Choose a language" className="grid grid-cols-2 gap-3 sm:grid-cols-3">{PHRASES.map(([c, native, en], i) => (
        <button key={c} aria-label={en} aria-pressed={n === i} onClick={() => setN(i)} className="glow-card min-h-[4.25rem] px-4 py-2 text-left leading-snug aria-pressed:border-volt aria-pressed:shadow-[0_0_24px_-6px_#d5ff36]"><span lang={c} className="block text-lg font-semibold">{native}</span><span className="text-sm text-soft">{en}</span></button>))}
        <Link href="/languages" className="glow-card flex min-h-[4.25rem] items-center gap-3 px-4 font-medium"><Languages aria-hidden className="size-5 text-volt" />6 more</Link></div>
    </>
  );
}
