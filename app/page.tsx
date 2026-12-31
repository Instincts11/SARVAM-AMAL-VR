import {
  ArrowRight, AudioLines, CalendarClock, ChartNoAxesColumn, CircleCheck, FileText, Files,
  ListChecks, Mail, NotebookPen, ReceiptIndianRupee, ScanText, ShieldCheck,
  Users, Zap, BellRing,
} from "lucide-react";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site";
import { Dunes } from "@/features/site-dunes";
import { Peak } from "@/features/site-peak";
import { Hero } from "@/features/site-home";
import { Later } from "@/features/site-later";
import { Repeats } from "@/features/site-repeats";
import { StageWalk } from "@/features/site-stages";
import { SOLUTIONS, startWith } from "@/lib/content";

const FACTS = [
  [AudioLines, "23 languages", "All 22 scheduled, and English"], [Zap, "10 complete jobs", "From request to finished file"],
  [Users, "For everyone", "Students to entrepreneurs"], [ShieldCheck, "Execution with proof", "Checked, downloadable results"],
] as const;
const DOES = ["Understands what you mean, and quotes your words", "Asks if anything is missing", "Carries out every step you approve", "Checks the result before it says “done”"];
/** Placed around the laptop, clockwise halves: three on the left, three on the right. */
const AROUND = [
  [FileText, "Create a quotation", "Make a quotation for twenty office chairs", "xl:left-[4%] xl:top-[2%]"], [Mail, "Draft an email", "Draft a follow-up message to a customer", "xl:left-0 xl:top-[36%]"],
  [ChartNoAxesColumn, "Write a report", "Write a short report from my information", "xl:left-[4%] xl:top-[70%]"], [ListChecks, "Plan my work", "Organise my work for this season", "xl:right-[3%] xl:top-0"],
  [NotebookPen, "Plan a lesson", "Prepare a lesson plan on photosynthesis", "xl:right-0 xl:top-[33%]"], [BellRing, "Set a reminder", "Remind me to call the supplier tomorrow at ten", "xl:right-[3%] xl:top-[66%]"],
] as const;
const SOLUTION_ICONS = [ReceiptIndianRupee, Files, ListChecks, ScanText, Mail, CalendarClock];
const SAY = ["“Make a quotation for twenty office chairs”", "“Summarise my meeting notes”", "“Create a study schedule for my exams”", "Attach a bill, a letter or a photo", "“Draft a follow-up message to a customer”", "A report of your week, every Friday"];
const eyebrow = "text-sm font-bold tracking-[0.08em] text-volt uppercase";
const title = "display mt-3 text-[clamp(2.1rem,3.5vw,3.4rem)]";

function LaptopArt() {
  return (
    <svg viewBox="0 0 440 270" className="h-auto w-full overflow-visible" role="img" aria-label="A laptop showing the SAKSHAM name">
      <defs>
        <linearGradient id="lid" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#2c3a00" /><stop offset=".45" stopColor="#10110e" /><stop offset="1" stopColor="#1b2203" /></linearGradient>
        <linearGradient id="deck" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4a4d42" /><stop offset="1" stopColor="#1c1e18" /></linearGradient>
        <radialGradient id="halo"><stop offset="0" stopColor="#d5ff36" stopOpacity=".34" /><stop offset="1" stopColor="#d5ff36" stopOpacity="0" /></radialGradient>
        <clipPath id="screen"><path d="M99 34 368 12 346 212 78 204z" /></clipPath>
      </defs>
      <ellipse cx="225" cy="150" rx="235" ry="150" fill="url(#halo)" />
      <path d="M96 27q1-6 7-6.500L369 4q8-.5 7 7L352 219 70 210z" fill="#0a0b08" stroke="#d5ff36" strokeWidth="1.8" />
      <path d="M99 34 368 12 346 212 78 204z" fill="url(#lid)" />
      <g clipPath="url(#screen)" fill="none" stroke="#d5ff36">{Array.from({ length: 14 }, (_, i) => <path key={i} strokeOpacity={0.55 - i * 0.033} strokeWidth=".8" d={`M60 ${150 + i * 5}C130 ${110 + i * 9} 170 ${215 - i * 2} 235 ${190 + i * 2}S330 ${120 + i * 8} 380 ${95 + i * 9}`} />)}</g>
      <g transform="matrix(.98 -.08 -.04 1 136 66)"><svg width="84" height="56" x="44" viewBox="0 0 48 32" fill="none" stroke="#d5ff36" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"><path d="M24 16C20 9 16 6 11.5 6a9.5 9.5 0 0 0 0 19.500C16 25.5 20 22 24 16s8-9.5 12.5-9.500c5 0 8 3.5 8.5 7.5" /><path d="M29.5 21.500l5 5L45 16" /></svg>
        <text x="86" y="88" textAnchor="middle" fill="#f5f5ed" fontSize="30" fontWeight="700" letterSpacing="-.5">SAKSHAM</text></g>
      <path d="M70 210 352 219 236 254q-4 1-9 1L8 243q-7-1-1-4z" fill="url(#deck)" stroke="#6b6e60" strokeWidth=".6" />
      <path d="M84 214 318 221 250 239 40 230z" fill="#10110e" />
      <path d="M7 240 228 252 352 219" fill="none" stroke="#d5ff36" strokeOpacity=".7" strokeWidth="1.2" />
    </svg>
  );
}

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="overflow-x-clip">
        <section className="screen relative isolate !p-0">
          <div aria-hidden className="absolute inset-0 -z-20 bg-[radial-gradient(50rem_30rem_at_70%_52%,rgb(213_255_54/0.17),transparent_70%)]" />
          <Dunes shape="sides" className="absolute inset-x-0 bottom-0 -z-10 h-44 w-full small:hidden" />
          <Hero />
        </section>

        <div className="screen relative isolate !pb-0 md:max-lg:!pt-16"><section id="product" className="lg:my-auto">
          <Dunes shape="sweep" className="absolute inset-x-0 bottom-0 -z-10 h-80 w-full [mask-image:linear-gradient(90deg,transparent_15%,#000_60%)]" />
          <div className="wrap grid items-center gap-x-10 gap-y-14 pb-20 md:max-lg:grid-cols-[0.8fr_1fr] md:max-lg:gap-x-6 md:max-lg:pb-12 lg:grid-cols-12 lg:pb-8">
            <div className="lg:col-span-5">
              <p className={eyebrow}>What is SAKSHAM?</p>
              <h2 className="display mt-3 text-[clamp(2.1rem,2.75vw,2.9rem)] md:max-lg:text-[2.8vw] xl:whitespace-nowrap"><span className="block">More than a chatbot.</span> A doer that <span className="text-volt">gets things done.</span></h2>
              <p className="mt-6 text-lg text-soft md:max-lg:mt-4 md:max-lg:text-base">SAKSHAM understands your goal, asks the right questions, makes a plan, does the work and gives you something you can use: a quotation, a report, a study plan or a business document.</p>
              <ul className="mt-6 space-y-3 text-lg md:max-lg:mt-5 md:max-lg:space-y-2 md:max-lg:text-base">{DOES.map((x) => <li key={x} className="flex gap-3"><CircleCheck aria-hidden className="mt-1 size-5 shrink-0 text-volt md:max-lg:mt-0.5" />{x}</li>)}</ul>
            </div>
            <div className="relative lg:col-span-7">
              <div className="mx-auto max-w-md xl:w-[56%] xl:max-w-none"><LaptopArt /></div>
              <ul className="narrow:-mx-2 mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 md:max-lg:mt-8 md:max-lg:gap-2.5 xl:mt-0 xl:block">{AROUND.map(([Icon, label, ask, place]) => <li key={label} className={`xl:absolute xl:w-[25%] xl:max-w-52 ${place}`}><Link href={startWith(ask)} className="glow-card flex h-full items-center gap-3 p-3.5 leading-snug font-medium md:max-lg:gap-2 md:max-lg:p-2.5 md:max-lg:text-sm"><Icon aria-hidden className="size-6 shrink-0 text-volt md:max-lg:size-5" strokeWidth={1.7} />{label}</Link></li>)}</ul>
            </div>
          </div>
        </section>
        <section aria-label="At a glance" className="border-y border-volt/50 bg-[linear-gradient(90deg,transparent,rgb(213_255_54/0.07)_50%,transparent)] shadow-[0_0_50px_-18px_#d5ff36]">
          <ul className="wrap grid gap-y-8 py-9 lg:py-6 sm:grid-cols-2 xl:grid-cols-4">{FACTS.map(([Icon, k, v]) => <li key={k} className="flex items-center gap-5 border-line xl:justify-center xl:border-l xl:px-4 xl:first:border-0"><Icon aria-hidden className="size-9 shrink-0 text-volt" strokeWidth={1.6} /><p className="leading-snug"><span className="block text-xl font-bold tracking-tight">{k}</span><span className="text-soft">{v}</span></p></li>)}</ul>
        </section></div>

        <section id="uses" className="screen"><div className="wrap">
          <p className={eyebrow}>Stop procrastinating</p>
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4"><h2 className={title}>You keep saying later. <span className="text-volt">Say it once instead.</span></h2><Link href="/use-cases" className="group flex min-h-11 items-center gap-2 text-lg font-semibold text-volt">Explore all use cases<ArrowRight className="size-5 transition-transform group-hover:translate-x-1" /></Link></div>
          <Later />
        </div></section>

        <section id="how" className="screen border-y border-line bg-coal"><div className="wrap">
          <div className="grid items-end gap-x-12 gap-y-5 lg:grid-cols-12"><h2 className="display text-[clamp(2.6rem,5.2vw,4.75rem)] lg:col-span-7">How SAKSHAM works</h2><div className="lg:col-span-5"><p className="text-lg text-soft">Follow one request through all six stages. Choose a stage, or let it walk you through. <Link href="/how-it-works" className="font-semibold text-volt underline decoration-volt/40 underline-offset-4 hover:decoration-volt">See what happens inside</Link></p></div></div>
          <StageWalk />
        </div></section>

        <section id="repeats" className="screen"><div className="wrap grid items-center gap-x-20 gap-y-12 lg:grid-cols-12">
          <div className="lg:col-span-5"><p className={eyebrow}>Work that repeats itself</p><h2 className="display mt-3 text-[clamp(2.5rem,4.6vw,4.25rem)]">Set it once. <span className="text-volt">Never put it off again.</span></h2>
            <p className="mt-6 text-lg text-soft">Some work comes back every week, and every week it waits. Choose a moment and an action, and SAKSHAM does it on time. It works only inside your account and never messages anyone for you.</p>
            <Link href="/automations" className="btn btn-main btn-lg mt-8">Set up an automation<ArrowRight className="size-5" /></Link></div>
          <div className="lg:col-span-7"><Repeats /></div>
        </div></section>

        <section id="jobs" className="screen border-t border-line"><div className="wrap">
          <div className="grid items-end gap-x-12 gap-y-3 lg:grid-cols-12"><h2 className="display text-[clamp(2.1rem,3.5vw,3.4rem)] lg:col-span-7">Real tasks. Real results.</h2>
            <p className="text-lg text-soft lg:col-span-5">Here is what SAKSHAM can do for you right now. Choose one to start.</p></div>
          <ul className="narrow:-mx-2 mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{SOLUTIONS.map((s, i) => { const Icon = SOLUTION_ICONS[i]; return <li key={s.key}><Link href={s.href} className="glow-card group flex h-full flex-col p-6 narrow:p-4 lg:min-h-[13.5rem]"><span className="flex items-start justify-between"><Icon aria-hidden className="size-9 text-volt" strokeWidth={1.6} /><ArrowRight aria-hidden className="size-5 text-volt transition-transform group-hover:translate-x-1" /></span><span className="mt-5 text-xl leading-tight font-semibold tracking-tight">{s.name}</span><span className="mt-1.5 leading-snug text-soft">{s.text}</span><span className="mt-auto pt-4 text-sm text-muted">{SAY[i]}</span></Link></li>; })}</ul>
        </div></section>

        <section className="screen screen-end screen-band relative isolate overflow-hidden max-lg:!pt-10 max-lg:!pb-12">
          <div className="relative py-8 sm:py-[5vw]">
            <div aria-hidden className="absolute inset-x-0 -inset-y-8 -z-20 [mask-image:linear-gradient(90deg,transparent_33%,#000_56%)]">
              <div className="absolute inset-x-0 inset-y-8 bg-[radial-gradient(45%_75%_at_60%_0%,rgb(213_255_54/0.3),transparent),radial-gradient(45%_60%_at_52%_100%,rgb(213_255_54/0.2),transparent),linear-gradient(90deg,transparent,rgb(213_255_54/0.07)_35%,rgb(213_255_54/0.07)_70%,transparent)]" />
              {["top-8", "bottom-8"].map((edge) => <div key={edge} className={`absolute inset-x-0 h-0.5 bg-[linear-gradient(90deg,transparent_12%,var(--color-volt)_45%,#efffa8_60%,var(--color-volt)_72%,transparent_96%)] shadow-[0_0_24px_-4px_#d5ff36] ${edge}`} />)}
            </div>
            <div className="wrap grid items-center gap-x-4 text-center max-sm:grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,0.42fr)_auto_minmax(0,0.42fr)] lg:gap-x-10">
              <h2 className="display text-[clamp(1.9rem,2.3vw,3rem)] !leading-[1.2] max-sm:text-[max(0.95rem,2.35vw)] min-[30rem]:max-sm:justify-self-end sm:col-start-2 sm:max-lg:text-[2.35vw]">Turn your ideas, tasks and responsibilities <br className="max-[30rem]:hidden" />into completed work <span className="text-volt">— with SAKSHAM.</span></h2>
              <div className="sm:justify-self-end"><Link href="/workspace" className="btn btn-main btn-lg whitespace-nowrap max-lg:min-h-11 max-lg:px-3.5 max-lg:text-sm max-md:px-2 max-md:text-[0.8rem]">Get started free<ArrowRight className="size-5 max-lg:size-4 max-md:hidden" /></Link><p className="mt-3 text-soft max-lg:mt-1.5 max-lg:text-xs max-md:mx-auto max-md:max-w-24">No credit card required</p></div>
            </div>
            {/* Both pictures keep their shape and hang from the band, so the scene is the same at every width. */}
            <Peak className="absolute bottom-[-2.6vw] left-0 -z-10 aspect-[1.9] w-[39%] max-[30rem]:opacity-70" />
            <Dunes shape="rise" className="absolute right-0 bottom-[-2.6vw] -z-10 aspect-[1.45] w-[17%] [mask-image:linear-gradient(90deg,transparent,#000_45%)]" />
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
