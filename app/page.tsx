import Link from "next/link";
import { Logo, Saathi } from "@/components/brand";
import { HeroScene, LanguageDemo, LandingHeader, Problems, Walkthrough } from "@/features/landing";

const PEOPLE = [
  ["Student", "Create a realistic study schedule for my exams", "A timetable, tasks and reminders"],
  ["Freelancer", "Prepare a project proposal for my website client", "A proposal in PDF and Word"],
  ["Shopkeeper", "Make a quotation for twenty office chairs", "A quotation with GST worked out"],
  ["Teacher", "Prepare a lesson plan on photosynthesis", "A lesson plan to review and print"],
  ["Farmer", "Organise my work for this season", "A dated checklist from your own activities"],
  ["Office employee", "Summarise my meeting notes and list the follow-ups", "Minutes, with actions added as tasks"],
  ["Entrepreneur", "Draft a follow-up message to a customer", "A message for you to send"],
];
const STAGES = [
  ["Ask", "Speak or type, in your language."],
  ["Understand", "Each fact is tied to the words you used."],
  ["Clarify", "Missing a price? You get a question, not a guess."],
  ["Plan", "See every step, and change what you like."],
  ["Execute", "Work starts only when you approve."],
  ["Verify", "Files are opened and totals recalculated."],
];
const TRUST = [
  ["You approve first", "No task, reminder or file is created until you say yes."],
  ["No invented figures", "In quotations, messages and proposals, a number you did not supply is caught and marked for you to confirm."],
  ["A record of everything", "See each step, each check and each request made to Sarvam."],
  ["Your data stays yours", "Delete conversations, documents or your whole account at any time."],
];

export default function Landing() {
  return (
    <>
      <LandingHeader />
      <main id="top" className="overflow-x-clip">
        <section className="relative mx-auto max-w-[92rem] px-5 pt-28 pb-24 sm:pt-32">
          <div aria-hidden className="absolute top-40 right-0 -z-10 h-[34rem] w-[44rem] bg-[radial-gradient(closest-side,rgb(213_255_54/0.13),transparent)]" />
          <p className="mb-5 font-semibold text-volt">Your personal AI workforce</p>
          <h1 className="display text-[clamp(2.35rem,8.2vw,8.6rem)]">YOUR INTENTIONS DESERVE EXECUTION.</h1>
          <div className="mt-10 grid gap-14 lg:mt-8 lg:grid-cols-[1fr_1.15fr] lg:items-start">
            <div>
              <p className="max-w-md text-xl text-soft">Speak naturally. Tell SAKSHAM what needs to get done. It asks for what is missing, does the work, and checks the result.</p>
              <div className="mt-8 flex flex-wrap gap-3"><Link href="/workspace" className="btn btn-main min-h-14 px-8 text-lg">Get started</Link><a href="#how" className="btn btn-quiet min-h-14 px-8 text-lg">Explore SAKSHAM</a></div>
            </div>
            <HeroScene />
          </div>
        </section>

        <section className="border-t border-line bg-coal py-24"><div className="mx-auto max-w-[92rem] px-5">
          <h2 className="display text-4xl sm:text-6xl">TOO MUCH TO DO. TOO LITTLE TIME.</h2>
          <Problems />
        </div></section>

        <section id="how" className="mx-auto max-w-[92rem] scroll-mt-16 px-5 py-24">
          <div className="grid gap-12 lg:grid-cols-[1fr_1.6fr]">
            <h2 className="h1 lg:sticky lg:top-28 lg:self-start">Six stages. You see all of them.</h2>
            <ol>
              {STAGES.map(([name, text], i) => (
                <li key={name} className="grid grid-cols-[4.5rem_1fr] items-baseline gap-4 border-t border-line py-6 last:border-b sm:grid-cols-[7rem_1fr_1.3fr]">
                  <span className="figure text-6xl text-volt sm:text-7xl">{i + 1}</span>
                  <span className="text-2xl font-bold sm:text-3xl">{name}</span>
                  <span className="col-start-2 text-lg text-muted sm:col-start-3">{text}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="product" className="scroll-mt-16 border-y border-line bg-coal py-24"><div className="mx-auto max-w-[92rem] px-5">
          <h2 className="h1 max-w-4xl">It asks. It does not assume.</h2>
          <p className="mt-4 mb-12 max-w-2xl text-lg text-muted">Follow one quotation from a vague request to a checked file. This is an illustration; the real one is a click away.</p>
          <Walkthrough />
        </div></section>

        <section id="uses" className="mx-auto max-w-[92rem] scroll-mt-16 px-5 py-24">
          <h2 className="h1 max-w-4xl">One workforce, whatever your work is</h2>
          <ul className="mt-12 border-t border-line">
            {PEOPLE.map(([who, ask, get]) => (
              <li key={who} className="border-b border-line"><Link href={`/workspace?q=${encodeURIComponent(ask)}`} className="group -mx-3 grid gap-x-8 gap-y-1 rounded-xl px-3 py-6 transition-colors hover:bg-volt hover:text-obsidian md:grid-cols-[11rem_1.6fr_1fr_auto] md:items-center">
                <span className="text-muted group-hover:text-obsidian">{who}</span><span className="text-2xl font-bold">“{ask}”</span><span className="text-muted group-hover:text-obsidian">{get}</span><span className="font-semibold text-volt group-hover:text-obsidian">Try it</span>
              </Link></li>
            ))}
          </ul>
        </section>

        <section id="languages" className="on-volt scroll-mt-16 bg-volt py-24 text-obsidian"><div className="mx-auto max-w-[92rem] px-5">
          <h2 className="display text-5xl sm:text-7xl lg:text-8xl">Speak your language</h2>
          <p className="mt-4 mb-12 max-w-2xl text-xl">Choose one. Sarvam translates a greeting and says it aloud, live.</p>
          <LanguageDemo />
        </div></section>

        <section id="trust" className="mx-auto grid max-w-[92rem] scroll-mt-16 gap-14 px-5 py-24 lg:grid-cols-[1fr_1.6fr]">
          <h2 className="h1">You stay in charge</h2>
          <dl className="grid gap-x-12 gap-y-10 sm:grid-cols-2">{TRUST.map(([k, v]) => <div key={k}><dt className="text-2xl font-bold">{k}</dt><dd className="mt-1 text-lg text-muted">{v}</dd></div>)}</dl>
        </section>

        <section className="border-t border-line bg-coal px-5 py-24"><div className="mx-auto grid max-w-[92rem] items-end gap-10 lg:grid-cols-[1fr_auto]">
          <h2 className="display max-w-5xl text-4xl sm:text-6xl lg:text-7xl">LESS TIME MANAGING WORK. MORE TIME GETTING IT DONE.</h2>
          <div><Saathi className="mb-5 size-28" /><Link href="/workspace" className="btn btn-main min-h-14 px-8 text-lg">Start using SAKSHAM</Link></div>
        </div></section>
      </main>
      <footer className="border-t border-line px-5 py-8"><div className="mx-auto flex max-w-[92rem] flex-wrap items-center justify-between gap-4"><Logo /><p className="text-muted">Built with Sarvam AI for the Year-End Hackathon 2026.</p></div></footer>
    </>
  );
}
