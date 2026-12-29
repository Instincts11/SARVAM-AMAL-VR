import {
  ArrowRight, AudioLines, Brain, CalendarClock, ChartNoAxesColumn, CircleCheck, FileText, Files, GraduationCap, House, Laptop, Layers,
  Lightbulb, ListChecks, Mail, MessageCircleMore, MessageCircleQuestionMark, Mic, NotebookPen, Play, ReceiptIndianRupee, ScanText, ShieldCheck,
  Sprout, Store, Users, Zap, BriefcaseBusiness, BellRing,
} from "lucide-react";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site";
import { Dunes } from "@/features/site-dunes";
import { Hero, SpeakBand } from "@/features/site-home";
import { slug, SOLUTIONS, STAGES, startWith } from "@/lib/content";
import entrepreneur from "@/public/people/entrepreneur.webp";
import farmer from "@/public/people/farmer.webp";
import freelancer from "@/public/people/freelancer.webp";
import office from "@/public/people/office-employee.webp";
import shopkeeper from "@/public/people/shopkeeper.webp";
import student from "@/public/people/student.webp";
import teacher from "@/public/people/teacher.webp";

const FACTS = [
  [AudioLines, "11 languages", "English and ten Indian languages"], [Zap, "10 complete jobs", "From request to finished file"],
  [Users, "For everyone", "Students to entrepreneurs"], [ShieldCheck, "Execution with proof", "Checked, downloadable results"],
] as const;
const DOES = ["Understands what you mean, and quotes your words", "Asks if anything is missing", "Carries out every step you approve", "Checks the result before it says “done”"];
/** Placed around the laptop, clockwise halves: three on the left, three on the right. */
const AROUND = [
  [FileText, "Create a quotation", "Make a quotation for twenty office chairs", "xl:left-[4%] xl:top-[2%]"], [Mail, "Draft an email", "Draft a follow-up message to a customer", "xl:left-0 xl:top-[36%]"],
  [ChartNoAxesColumn, "Write a report", "Write a short report from my information", "xl:left-[4%] xl:top-[70%]"], [ListChecks, "Plan my work", "Organise my work for this season", "xl:right-[3%] xl:top-0"],
  [NotebookPen, "Plan a lesson", "Prepare a lesson plan on photosynthesis", "xl:right-0 xl:top-[33%]"], [BellRing, "Set a reminder", "Remind me to call the supplier tomorrow at ten", "xl:right-[3%] xl:top-[66%]"],
] as const;
const PEOPLE: [string, StaticImageData, typeof Store, string][] = [
  ["Student", student, GraduationCap, "Study plans, reports and reminders"], ["Freelancer", freelancer, Laptop, "Proposals, invoices and client messages"],
  ["Shopkeeper", shopkeeper, Store, "Quotations, invoices and follow-ups"], ["Teacher", teacher, Lightbulb, "Lesson plans, activities and documents"],
  ["Farmer", farmer, Sprout, "Season plans, checklists and reminders"], ["Office employee", office, BriefcaseBusiness, "Minutes, reports and follow-ups"],
  ["Entrepreneur", entrepreneur, House, "Quotations, plans and weekly reports"],
];
const STAGE_ICONS = [MessageCircleMore, Brain, MessageCircleQuestionMark, Layers, Play, ShieldCheck];
const SOLUTION_ICONS = [ReceiptIndianRupee, Files, ListChecks, ScanText, Mail, CalendarClock];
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
        <section className="relative isolate">
          <div aria-hidden className="absolute inset-0 -z-20 bg-[radial-gradient(60rem_34rem_at_66%_38%,rgb(213_255_54/0.13),transparent_70%)]" />
          <Dunes shape="sides" className="absolute inset-x-0 bottom-0 -z-10 h-60 w-full" />
          <Hero />
        </section>

        <section aria-label="At a glance" className="border-y border-volt/50 bg-[linear-gradient(90deg,transparent,rgb(213_255_54/0.07)_50%,transparent)] shadow-[0_0_50px_-18px_#d5ff36]">
          <ul className="wrap grid gap-y-8 py-9 sm:grid-cols-2 xl:grid-cols-4">{FACTS.map(([Icon, k, v]) => <li key={k} className="flex items-center gap-5 border-line xl:justify-center xl:border-l xl:px-4 xl:first:border-0"><Icon aria-hidden className="size-9 shrink-0 text-volt" strokeWidth={1.6} /><p className="leading-snug"><span className="block text-xl font-bold tracking-tight">{k}</span><span className="text-soft">{v}</span></p></li>)}</ul>
        </section>

        <section id="product" className="relative isolate scroll-mt-16 border-b border-line">
          <Dunes shape="sweep" className="absolute inset-x-0 bottom-0 -z-10 h-80 w-full [mask-image:linear-gradient(90deg,transparent_15%,#000_60%)]" />
          <div className="wrap grid items-center gap-x-10 gap-y-14 py-20 lg:grid-cols-12 lg:py-28">
            <div className="lg:col-span-5">
              <p className={eyebrow}>What is SAKSHAM?</p>
              <h2 className="display mt-3 text-[clamp(2.1rem,2.75vw,2.9rem)] xl:whitespace-nowrap"><span className="block">More than a chatbot.</span> A doer that <span className="text-volt">gets things done.</span></h2>
              <p className="mt-6 text-lg text-soft">SAKSHAM understands your goal, asks the right questions, makes a plan, does the work and gives you something you can use: a quotation, a report, a study plan or a business document.</p>
              <ul className="mt-6 space-y-3 text-lg">{DOES.map((x) => <li key={x} className="flex gap-3"><CircleCheck aria-hidden className="mt-1 size-5 shrink-0 text-volt" />{x}</li>)}</ul>
            </div>
            <div className="relative lg:col-span-7">
              <div className="mx-auto max-w-md xl:w-[56%] xl:max-w-none"><LaptopArt /></div>
              <ul className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:mt-0 xl:block">{AROUND.map(([Icon, label, ask, place]) => <li key={label} className={`xl:absolute xl:w-[25%] xl:max-w-52 ${place}`}><Link href={startWith(ask)} className="glow-card flex h-full items-center gap-3 p-3.5 leading-snug font-medium"><Icon aria-hidden className="size-6 shrink-0 text-volt" strokeWidth={1.7} />{label}</Link></li>)}</ul>
            </div>
          </div>
        </section>

        <section id="uses" className="scroll-mt-16"><div className="wrap pt-20 lg:pt-24">
          <p className={eyebrow}>Built for real people</p>
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4"><h2 className={title}>One platform. <span className="text-volt">Many professions.</span></h2><Link href="/use-cases" className="group flex min-h-11 items-center gap-2 text-lg font-semibold text-volt">Explore all use cases<ArrowRight className="size-5 transition-transform group-hover:translate-x-1" /></Link></div>
          <ul tabIndex={0} aria-label="Who uses SAKSHAM" className="-mx-5 mt-10 flex snap-x scroll-px-5 gap-4 overflow-x-auto px-5 pt-1 pb-3 [scrollbar-color:var(--color-edge)_transparent] sm:-mx-8 sm:scroll-px-8 sm:px-8 xl:mx-0 xl:grid xl:grid-cols-7 xl:overflow-visible xl:px-0">{PEOPLE.map(([who, photo, Icon, text]) => (
            <li key={who} className="w-52 shrink-0 snap-start xl:w-auto"><Link href={`/use-cases#${slug(who)}`} className="glow-card group flex h-full flex-col overflow-hidden">
              <Image src={photo} alt="" placeholder="blur" sizes="224px" className="aspect-[2/1] w-full object-cover" />
              <span className="flex flex-1 flex-col p-3.5"><span className="flex items-center gap-2 text-[1.06rem] whitespace-nowrap leading-tight font-semibold tracking-tight"><Icon aria-hidden className="size-5 shrink-0 text-volt" strokeWidth={1.8} />{who}</span><span className="mt-3 mb-5 leading-snug text-soft">{text}</span><span aria-hidden className="mt-auto ml-auto grid size-8 place-items-center rounded-full bg-volt text-obsidian transition-transform group-hover:translate-x-1"><ArrowRight className="size-4" strokeWidth={2.5} /></span></span>
            </Link></li>))}</ul>
        </div></section>

        <section id="how"><div className="wrap pt-16 lg:pt-20"><div className="rounded-2xl border border-line bg-coal p-5 sm:p-8 lg:p-10">
          <p className={eyebrow}>Simple. Intelligent. Reliable.</p>
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4"><h2 className={title}>How SAKSHAM works</h2><Link href="/how-it-works" className="group flex min-h-11 items-center gap-2 text-lg font-semibold text-volt">See each stage<ArrowRight className="size-5 transition-transform group-hover:translate-x-1" /></Link></div>
          <ol className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 xl:gap-9">{STAGES.map((s, i) => { const Icon = STAGE_ICONS[i]; return (
            <li key={s.name} className={`relative rounded-xl border p-5 ${i ? "border-line bg-card" : "border-volt bg-[linear-gradient(160deg,#465600,#1c1e18_75%)]"}`}>
              <div className="flex items-center justify-between"><span className="font-semibold text-soft tabular-nums">0{i + 1}</span><Icon aria-hidden className="size-8 text-volt" strokeWidth={1.6} /></div>
              <h3 className="mt-5 text-xl font-semibold tracking-tight">{s.name}</h3><p className="mt-1 leading-snug text-soft">{s.short}</p>
              {i < 5 && <ArrowRight aria-hidden className="absolute top-1/2 -right-[1.875rem] hidden size-6 -translate-y-1/2 text-volt xl:block" />}
            </li>); })}</ol>
        </div></div></section>

        <section id="languages" className="scroll-mt-16"><div className="wrap pt-6"><div className="relative isolate overflow-hidden rounded-2xl border border-volt/40 bg-[linear-gradient(180deg,#171812_40%,#333f00)] shadow-[0_24px_60px_-40px_#d5ff36]">
          <Dunes shape="sweep" className="absolute inset-x-0 bottom-0 -z-10 h-44 w-full opacity-80 [mask-image:linear-gradient(90deg,transparent_30%,#000_60%)]" />
          <div className="grid items-center gap-x-8 gap-y-9 p-6 sm:p-10 xl:grid-cols-[1.25fr_1fr_1.25fr]">
            <div className="flex flex-col gap-6 sm:flex-row"><span className="grid size-16 shrink-0 place-items-center rounded-xl border border-volt/60 bg-obsidian text-volt"><Mic aria-hidden className="size-8" /></span>
              <div><p className={eyebrow}>Multilingual and voice first</p><h2 className="display mt-2 text-3xl xl:text-[1.9rem]"><span className="block">Speak in your language.</span> Get work done.</h2><p className="mt-4 text-soft">English, Malayalam, Hindi, Tamil, Telugu, Kannada, Bengali, Marathi, Gujarati, Punjabi and Odia.</p></div></div>
            <SpeakBand />
          </div>
        </div></div></section>

        <section id="jobs" className="scroll-mt-16"><div className="wrap py-20 lg:py-24">
          <h2 className="display text-[clamp(2.1rem,3.5vw,3.4rem)]">Real tasks. Real results.</h2>
          <p className="mt-3 text-lg text-soft">Here is what SAKSHAM can do for you right now. Choose one to start.</p>
          <ul className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">{SOLUTIONS.map((s, i) => { const Icon = SOLUTION_ICONS[i]; return <li key={s.key}><Link href={s.href} className="glow-card flex h-full flex-col p-5"><Icon aria-hidden className="size-8 text-volt" strokeWidth={1.6} /><span className="mt-5 text-lg leading-tight font-semibold tracking-tight">{s.name}</span><span className="mt-2 leading-snug text-soft">{s.text}</span></Link></li>; })}</ul>
        </div></section>

        <section className="relative isolate border-y border-volt/50 bg-[radial-gradient(50rem_14rem_at_55%_100%,rgb(213_255_54/0.14),transparent_75%)]">
          <Dunes shape="peak" className="absolute bottom-0 left-0 -z-10 h-full w-[34rem] max-w-full opacity-45 [mask-image:linear-gradient(90deg,#000_55%,transparent)] lg:opacity-100" />
          <div className="wrap grid items-center gap-x-10 gap-y-8 py-20 text-center lg:grid-cols-[1fr_2.200fr_1fr]">
            <h2 className="display text-[clamp(1.9rem,3vw,3rem)] !leading-[1.15] lg:col-start-2">Turn your ideas, tasks and responsibilities into completed work <span className="text-volt">with SAKSHAM.</span></h2>
            <div><Link href="/workspace" className="btn btn-main btn-lg">Get started free<ArrowRight className="size-5" /></Link><p className="mt-3 text-soft">No account or card needed</p></div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
