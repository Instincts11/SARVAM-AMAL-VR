"use client";

import {
  ArrowRight, AudioLines, Bell, CalendarDays, Check, CircleCheck, CirclePlus, FileText, FolderOpen, House, Languages, Layers, ListChecks,
  Mic, Play, Upload, UserRound, Zap,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Mark } from "@/components/brand";
import { startWith } from "@/lib/content";
import face from "@/public/people/entrepreneur.webp";

const BARS = [10, 16, 24, 14, 30, 46, 28, 60, 84, 52, 100, 72, 94, 58, 78, 40, 62, 34, 48, 22, 30, 16, 20, 10];
function Wave({ className = "" }: { className?: string }) {
  return <span aria-hidden className={`flex items-center justify-center gap-[2px] ${className}`}>{BARS.map((h, i) => <span key={i} className="wave-bar w-[2px] rounded-full bg-volt" style={{ height: `${h}%`, animationDelay: `${(i % 7) * -0.21}s` }} />)}</span>;
}

/** A small sheet of paper, tilted out of its card. */
function Sheet({ title }: { title: string }) {
  return (
    <span aria-hidden className="block w-[4.9rem] rotate-3 rounded-[3px] bg-chalk p-2 text-obsidian shadow-[0_10px_24px_-8px_#000]">
      <span className="block text-[0.6rem] font-bold">{title}</span>
      {[0, 1, 2, 3, 4].map((r) => <span key={r} className={`mt-[5px] flex gap-1 ${r ? "" : "border-b border-obsidian/40 pb-1"}`}><span className="h-[3px] flex-1 rounded bg-obsidian/35" /><span className="h-[3px] w-2.5 rounded bg-obsidian/25" /><span className="h-[3px] w-4 rounded bg-obsidian/35" /></span>)}
      <span className="mt-2 ml-auto block h-2 w-9 rounded-sm bg-volt" />
    </span>
  );
}

const DAYS = Array.from({ length: 21 }, (_, i) => i);
type Feature = { icon: typeof Mic; name: string; text: string; href: string; art: ReactNode };
const FEATURES: Feature[] = [
  { icon: Mic, name: "Talk in your language", text: "Voice or text, in eleven languages.", href: "/languages", art: <Wave className="h-14 w-[4.6rem]" /> },
  { icon: FileText, name: "Understand documents", text: "Read the details in PDFs, photos and bills.", href: "/workspace", art: <Sheet title="INVOICE" /> },
  { icon: CalendarDays, name: "Plan and organise", text: "Study plans, work schedules and daily to-dos.", href: startWith("Create a realistic study schedule for my exams"), art: <span aria-hidden className="grid w-[5.4rem] grid-cols-7 gap-[3px] rounded-md border border-line bg-obsidian p-2"><span className="col-span-7 mb-0.5 text-[0.6rem] font-semibold">January</span>{DAYS.map((d) => <span key={d} className={`aspect-square rounded-[2px] ${d === 10 ? "bg-volt shadow-[0_0_8px_#d5ff36]" : d % 7 === 6 ? "bg-line" : "bg-edge/70"}`} />)}</span> },
  { icon: Layers, name: "Create business outputs", text: "Quotations, invoices, reports and more.", href: startWith("Make a quotation for twenty office chairs"), art: <Sheet title="Quotation" /> },
  { icon: Languages, name: "Multilingual assistant", text: "Replies in English, മലയാളം, हिन्दी, தமிழ் and more.", href: "/languages", art: <span aria-hidden className="flex w-[6.2rem] flex-col items-end gap-2 text-[0.7rem] leading-tight font-medium"><span className="rounded-full border border-line bg-obsidian px-2.5 py-1.5 whitespace-nowrap">How can I help?</span><span lang="ml" className="rounded-xl border border-volt px-2.5 py-1.5">എങ്ങനെ സഹായിക്കാം?</span></span> },
  { icon: Zap, name: "Automate your work", text: "Reminders, follow-ups and repeating tasks.", href: "/automations", art: <span aria-hidden className="w-[6.9rem] space-y-1.5 text-[0.64rem] font-medium">{["Daily check", "Payment reminder", "Weekly report"].map((x) => <span key={x} className="flex items-center justify-between gap-1 rounded-md border border-line bg-obsidian px-2 py-1 whitespace-nowrap">{x}<span className="flex h-3 w-5 shrink-0 justify-end rounded-full bg-volt p-0.5"><span className="size-2 rounded-full bg-obsidian" /></span></span>)}</span> },
];

const RECENT = [["Quotation for 20 chairs", "PDF · Completed"], ["Study plan, 10 days", "Plan · Completed"], ["Meeting summary", "Note · Completed"]];
const NAV = [[House, "Home"], [ListChecks, "Tasks"], [FolderOpen, "Files"], [Zap, "Automate"], [UserRound, "Profile"]] as const;
const QUICK = [[CirclePlus, "New task"], [Mic, "Voice chat"], [Upload, "Upload document"], [Zap, "Automate"]] as const;

/** Home screen of the phone. */
function PhoneHome() {
  return (
    <>
      <p className="mt-4 text-center text-[1.05rem] font-semibold tracking-tight">Good morning, Amal</p>
      <p className="mt-0.5 text-center text-[0.7rem] text-soft">What would you like to get done today?</p>
      <Wave className="mx-auto mt-2 h-11 w-32 shrink-0 drop-shadow-[0_0_8px_#d5ff36]" />
      <ul className="mt-3 grid grid-cols-4 gap-1.5">{QUICK.map(([Icon, label], i) => <li key={label} className={`flex aspect-square flex-col items-center justify-center gap-1.5 rounded-lg border text-center text-[0.58rem] leading-tight font-medium ${i ? "border-line bg-card" : "border-volt/50 bg-lift"}`}><Icon className="size-4 text-volt" />{label}</li>)}</ul>
      <p className="mt-4 flex justify-between text-[0.72rem] font-semibold">Recent tasks<span className="text-volt">View all</span></p>
      <ul className="mt-2 space-y-1.5">{RECENT.map(([a, b]) => <li key={a} className="flex items-center gap-2.5 rounded-lg border border-line bg-card px-2.5 py-2"><FileText className="size-4 shrink-0 text-volt" /><span className="min-w-0 flex-1 leading-tight"><span className="block truncate text-[0.7rem] font-semibold">{a}</span><span className="text-[0.6rem] text-muted">{b}</span></span><CircleCheck className="size-4 shrink-0 text-volt" /></li>)}</ul>
    </>
  );
}

/** The demo: one request from words to a file. Lines appear one at a time. */
function PhoneDemo({ step }: { step: number }) {
  const at = (n: number) => `transition duration-500 ${step >= n ? "" : "translate-y-3 opacity-0"}`;
  return (
    <div className="flex flex-1 flex-col gap-2.5 pt-5 text-[0.74rem] leading-snug">
      <p lang="ml" className={`ml-auto max-w-[88%] rounded-xl rounded-br-none bg-lift p-2.5 ${at(1)}`}><AudioLines className="mb-1 size-4 text-volt" />രവി ട്രേഡേഴ്സിന് 20 കസേരകളുടെ quotation വേണം.</p>
      <p lang="ml" className={`max-w-[88%] rounded-xl rounded-bl-none border border-line bg-card p-2.5 ${at(2)}`}>ഒരു കസേരയുടെ വില എത്രയാണ്?</p>
      <p lang="ml" className={`ml-auto rounded-xl rounded-br-none bg-lift p-2.5 ${at(3)}`}>₹4,500. GST 18%.</p>
      <div className={`rounded-xl border border-volt/50 bg-card p-2.5 ${at(4)}`}><p className="font-semibold">The plan</p><p className="mt-1.5 flex justify-between text-soft"><span>20 × ₹4,500</span><span>₹90,000</span></p><p className="flex justify-between text-soft"><span>GST 18%</span><span>₹16,200</span></p><p className="mt-1 flex justify-between font-bold text-volt"><span>Total</span><span>₹1,06,200</span></p>
        <p className={`mt-2.5 rounded-lg py-1.5 text-center font-semibold transition duration-500 ${step >= 5 ? "bg-volt text-obsidian" : "bg-lift"}`}>{step >= 5 ? "Approved" : "Approve and start"}</p></div>
      <p className={`flex items-center gap-2.5 rounded-xl border border-volt bg-obsidian p-2.5 font-semibold shadow-[0_0_24px_-6px_#d5ff36] ${at(6)}`}><FileText className="size-5 text-volt" /><span className="flex-1">Quotation.pdf<span className="block text-[0.62rem] font-normal text-soft">Opened and checked</span></span><Check className="size-4 text-volt" strokeWidth={3} /></p>
    </div>
  );
}

const PAUSE = [300, 1300, 1300, 1300, 1700, 1300, 3600];

/** The top of the home page. “Watch demo” plays a whole request inside the phone. */
export function Hero() {
  const [step, setStep] = useState(-1); // -1 is the phone's home screen
  useEffect(() => {
    if (step < 0) return;
    const timer = setTimeout(() => setStep(step >= 6 ? -1 : step + 1), PAUSE[step]);
    return () => clearTimeout(timer);
  }, [step]);
  const play = () => {
    setStep(0);
    // On a phone the demo sits below the button that starts it.
    document.getElementById("demo")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };
  const card = (f: Feature, i: number) => {
    const left = i < 3;
    return (
      <li key={f.name} className={`relative ${left ? ["hero:ml-3 hero:-mr-1", "hero:mr-1 hero:ml-1", "hero:mr-3"][i] : ["hero:ml-3", "hero:mr-1 hero:ml-1", "hero:mr-3"][i - 3]}`}>
        <Link href={f.href} className={`glow-card flex min-h-[7.6rem] items-center gap-3 border-volt/60 p-3.5 shadow-[0_0_26px_-10px_#d5ff36,inset_0_0_22px_-14px_#d5ff36] ${left ? "hero:-rotate-1" : "hero:rotate-1"}`}>
          <span className="min-w-0 flex-1"><span className="flex items-center gap-2.5"><span className="grid size-8 shrink-0 place-items-center rounded-lg border border-volt/40 bg-obsidian text-volt"><f.icon aria-hidden className="size-4" /></span><span className="leading-[1.15] font-semibold tracking-tight">{f.name}</span></span><span className="mt-2 block text-[0.82rem] leading-snug text-soft">{f.text}</span></span>
          <span className="shrink-0">{f.art}</span>
        </Link>
        <svg aria-hidden viewBox="0 0 40 40" className={`absolute top-1/2 hidden h-10 w-10 overflow-visible drop-shadow-[0_0_5px_#d5ff36] hero:block ${left ? "left-full" : "right-full"}`} fill="none" stroke="#d5ff36" strokeWidth="2"><path d={left ? "M0 0C18 0 16 14 44 14" : "M40 0C22 0 24 14 -4 14"} /><circle cx={left ? 0 : 40} cy="0" r="3.5" fill="#d5ff36" /></svg>
      </li>
    );
  };
  return (
    <div className="wrap relative grid items-center gap-x-6 gap-y-14 pt-28 lg:grid-cols-[1fr_24rem] hero:grid-cols-[minmax(0,1fr)_55rem] hero:pt-24">
      <div className="pb-2 hero:pb-24">
        <p className="inline-flex items-center gap-2.5 rounded-full border border-volt/40 bg-coal px-4 py-1.5 text-sm font-semibold tracking-wide">AI WORKFORCE FOR INDIA
          <svg aria-hidden viewBox="0 0 24 16" className="h-3.5 rounded-[2px]"><path fill="#ff9933" d="M0 0h24v5.4H0z" /><path fill="#fff" d="M0 5.3h24v5.4H0z" /><path fill="#138808" d="M0 10.6h24V16H0z" /><circle cx="12" cy="8" r="2" fill="none" stroke="#000080" strokeWidth=".7" /></svg></p>
        <h1 className="display mt-6 text-[clamp(2.9rem,4.6vw,5.2rem)] lg:max-hero:text-[6vw]">Your Personal <span className="block text-volt">AI Workforce.</span></h1>
        <p className="mt-6 max-w-xl text-lg text-soft sm:text-xl">Tell SAKSHAM what you need to get done. It understands, clarifies, plans, executes and verifies, in your language.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/workspace" className="btn btn-main btn-lg">Get started free<ArrowRight className="size-5" /></Link>
          <button onClick={play} className="btn btn-lg border border-volt/50 bg-obsidian hover:bg-lift">Watch demo<Play className="size-4 fill-volt text-volt" /></button>
        </div>
        <ul className="mt-8 grid max-w-sm grid-cols-2 gap-x-5 gap-y-3 text-soft">{["Multilingual", "Voice first", "Task execution", "Real deliverables"].map((x) => <li key={x} className="flex items-center gap-2"><CircleCheck aria-hidden className="size-[1.1rem] text-volt" />{x}</li>)}</ul>
      </div>

      <div className="relative isolate grid items-center gap-y-10 lg:max-hero:contents hero:grid-cols-[16.5rem_1fr_16.5rem] hero:pb-14">
        <div aria-hidden className="absolute inset-x-[-4%] bottom-0 -z-10 h-40 bg-[url(/hero/rocks.webp)] bg-[length:100%_100%] lg:max-hero:hidden hero:h-52" />
        <ul className="order-2 grid gap-4 sm:grid-cols-2 lg:max-hero:col-span-2 lg:grid-cols-3 hero:contents">
          <li className="contents hero:order-1 hero:block"><ul className="contents hero:block hero:space-y-6 hero:pb-10">{FEATURES.slice(0, 3).map(card)}</ul></li>
          <li className="contents hero:order-3 hero:block"><ul className="contents hero:block hero:space-y-6 hero:pb-10">{FEATURES.slice(3).map((f, i) => card(f, i + 3))}</ul></li>
        </ul>
        <div id="demo" className="relative isolate order-1 mx-auto scroll-mt-24 hero:order-2">
          <svg aria-hidden viewBox="0 0 400 110" className="absolute -bottom-9 left-1/2 -z-10 w-[25rem] -translate-x-1/2 overflow-visible" fill="none" stroke="#d5ff36"><ellipse cx="200" cy="55" rx="190" ry="38" strokeWidth="3" className="[filter:drop-shadow(0_0_8px_#d5ff36)_drop-shadow(0_0_22px_#d5ff36)]" /><ellipse cx="200" cy="55" rx="158" ry="29" strokeWidth="1.5" opacity=".75" /><ellipse cx="200" cy="55" rx="150" ry="26" fill="#d5ff36" fillOpacity=".14" stroke="none" /></svg>
          <div className="[perspective:1600px]"><Link href="/workspace" aria-label="Open the SAKSHAM workspace" className="phone block w-[17.5rem] rounded-[2.7rem] border-[3px] border-volt bg-[#1b1d16] p-[5px] outline-offset-8 transition-transform duration-500">
            <span className="block h-[36.5rem] overflow-hidden rounded-[2.3rem] bg-obsidian">
              <div aria-hidden className="flex h-full flex-col px-4 pt-3 pb-3">
                <div className="flex items-center justify-between px-1 text-[0.68rem] font-semibold"><span>9:41</span><span className="h-5 w-20 rounded-full bg-black" /><span className="flex items-end gap-[2px]">{[4, 6, 8, 10].map((h) => <span key={h} className="w-[2.5px] rounded-sm bg-chalk" style={{ height: h }} />)}<span className="ml-1 h-2.5 w-5 rounded-[3px] border border-chalk p-px"><span className="block h-full w-4/5 rounded-[1px] bg-chalk" /></span></span></div>
                <div className="mt-4 flex items-center gap-2"><Mark className="size-6 text-volt" /><span className="display text-sm">SAKSHAM</span><Bell className="ml-auto size-4" /><span className="size-7 overflow-hidden rounded-full"><Image src={face} alt="" sizes="160px" className="size-7 object-cover scale-150 object-[56%_30%]" /></span></div>
                {step < 0 ? <PhoneHome /> : <PhoneDemo step={step} />}
                <div className="mt-auto">
                  {step < 0 && <span className="mx-auto mb-2.5 grid size-12 place-items-center rounded-full border-2 border-volt text-volt shadow-[0_0_20px_-2px_#d5ff36]"><Mic className="size-5" /></span>}
                  <ul className="flex justify-between border-t border-line px-1 pt-2.5 text-[0.56rem] text-soft">{NAV.map(([Icon, label], i) => <li key={label} className={`flex flex-col items-center gap-1 ${i ? "" : "text-volt"}`}><Icon className="size-4" />{label}</li>)}</ul>
                </div>
              </div>
            </span>
          </Link></div>
          <p className="sr-only" aria-live="polite">{step === 0 ? "The demo is playing: a Malayalam request for twenty chairs, a question about the price, a plan for ₹1,06,200, approval, and a checked PDF." : ""}</p>
        </div>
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
