import type { Metadata } from "next";
import Link from "next/link";
import { Shot } from "@/components/shot";
import { Closing, SiteFooter, SiteHeader } from "@/components/site";
import { Artefact } from "@/features/site-artefacts";
import { DayArt } from "@/features/site-day";
import { jobOf, PEOPLE, slug, startWith } from "@/lib/content";
import farmer from "@/public/shots/use-farmer.webp";
import shopkeeper from "@/public/shots/use-shopkeeper.webp";
import office from "@/public/shots/use-office-employee.webp";
import freelancer from "@/public/shots/use-freelancer.webp";
import entrepreneur from "@/public/shots/use-entrepreneur.webp";
import teacher from "@/public/shots/use-teacher.webp";
import student from "@/public/shots/use-student.webp";

/** What each person gets, photographed in the running app after a real request. */
const SCREENS = {
  "Farmer": { src: farmer, alt: "The finished season plan: seven activities with start and finish dates from 4 January to 30 April, and two files.", note: "One sentence with seven activities and two dates became this checklist, a spreadsheet and seven tasks." },
  "Shopkeeper": { src: shopkeeper, alt: "A finished invoice for six waiting room benches with 18% GST and a grand total of ₹36,816, with PDF and spreadsheet files.", note: "An invoice from one sentence. The panel on the right shows the words behind each figure." },
  "Office employee": { src: office, alt: "Finished meeting minutes with a summary, decisions and open questions, saved as PDF and Word, with three follow-up tasks.", note: "Rough notes in, minutes out. The three follow-ups are already in the task list." },
  "Freelancer": { src: freelancer, alt: "A finished proposal for an online shop with approach, deliverables and timeline, saved as PDF and Word.", note: "A proposal written from the details given, with a Word copy to adjust." },
  "Entrepreneur": { src: entrepreneur, alt: "The automations page: a weekly PDF report on Fridays, a planning task on Mondays, and a follow-up task after each quotation.", note: "Three automations, each written as one plain sentence and each with a switch." },
  "Teacher": { src: teacher, alt: "A finished lesson plan on photosynthesis for Class 7 with learning goals, materials and activities.", note: "A 40 minute lesson for Class 7, ready to read, change and print." },
  "Student": { src: student, alt: "The task calendar for January, with the first study sessions in Physics, Chemistry and Maths and a goal at the end of each week.", note: "The first sessions and a goal for every week, on a calendar. The full timetable is in the PDF." },
};

export const metadata: Metadata = { title: "Use cases", description: "One ordinary day with a farmer, a shopkeeper, a teacher, a student and others who use SAKSHAM." };

/** Position on a line from 5 in the morning to midnight. */
const at = (time: string) => { const [h, m] = time.split(":").map(Number); return ((h + m / 60 - 5) / 19) * 100; };

export default function Page() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="overflow-x-clip">
        <section className="screen screen-hero"><div className="wrap max-lg:pt-14">
          <div className="grid gap-x-10 gap-y-12 lg:grid-cols-[1fr_1.12fr]"><div className="lg:self-center lg:pb-6"><h1 className="h0 lg:text-[min(7rem,6.9vw)] lg:whitespace-nowrap">One ordinary <br />Tuesday.</h1>
          <p className="mt-8 max-w-2xl text-xl text-soft sm:text-2xl">Seven people, seven pieces of work they would rather not do. These stories are examples. The jobs in them are real, and you can start any of them.</p></div>
            <DayArt className="h-auto w-full self-end" /></div>
          <nav aria-label="Times of day" className="max-lg:pt-10">
            <ul className="relative flex flex-wrap gap-2 lg:block lg:h-[5.6rem] lg:border-t-2 lg:border-chalk">{PEOPLE.map((p) => (
              <li key={p.who} className="lg:absolute lg:top-0" style={{ left: `${at(p.time)}%` }}><a href={`#${slug(p.who)}`} className="group flex min-h-11 items-center gap-2 rounded-full border border-line px-4 lg:block lg:rounded-none lg:border-0 lg:px-0"><span aria-hidden className="hidden h-6 w-0.5 bg-chalk transition-all group-hover:h-10 group-hover:bg-volt lg:block" /><span className="font-semibold tabular-nums transition-colors group-hover:text-volt lg:mt-2 lg:block lg:text-2xl">{p.time}</span><span className="text-muted">{p.who}</span></a></li>
            ))}</ul>
          </nav>
        </div></section>

        {PEOPLE.map((p, n) => (
          <section key={p.who} id={slug(p.who)} className={`tone-${p.tone}`}>
            <div className="screen"><div className="wrap grid items-center gap-x-16 gap-y-14 lg:grid-cols-12">
              <div className={`lg:col-span-6 ${n % 2 ? "lg:order-2" : ""}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-8"><p className="figure text-[clamp(5rem,9vw,8rem)] !tracking-[-0.055em]">{p.time}</p><p className="text-2xl font-semibold tracking-tight">{p.who}</p></div>
                <h2 className="hx mt-7 lg:text-[3.6rem]">{p.title}</h2><p className="mt-5 max-w-xl text-lg text-dim">{p.story}</p>
                <Link href={startWith(p.ask)} aria-label={`Try: ${p.ask}`} className="group mt-7 flex max-w-xl items-center justify-between gap-6 rounded-2xl rounded-bl-none border-2 border-[var(--fg)] p-5 narrow:-mx-2 narrow:p-4 transition-colors hover:bg-[var(--fg)] hover:text-[var(--bg)]"><span className="text-xl font-semibold tracking-tight">“{p.ask}”</span><span className="shrink-0 font-semibold underline underline-offset-4">Try it</span></Link>
              </div>
              <div className="narrow:-mx-2 lg:col-span-6"><Artefact job={p.jobs[0]} /></div>
            </div></div>
            <div className="screen max-lg:!pt-0"><div className="wrap grid items-center gap-x-14 gap-y-12 lg:grid-cols-12">
              <ul className={`border-b border-rule lg:col-span-4 ${n % 2 ? "lg:order-2" : ""}`}>{p.jobs.map((k) => { const j = jobOf(k)!; return <li key={k} className="border-t border-rule py-6"><h3 className="text-2xl font-semibold tracking-tight">{j.name}</h3><ul className="mt-2 space-y-1 text-lg text-dim">{j.get.map((g) => <li key={g}>{g}</li>)}</ul></li>; })}</ul>
              <Shot {...SCREENS[p.who as keyof typeof SCREENS]} className="max-lg:order-first lg:col-span-8" />
            </div></div>
          </section>
        ))}
        <Closing title="And your Tuesday?" text="Describe it. If it is a job SAKSHAM can do, it will ask for what it needs. If not, it will say so." />
      </main>
      <SiteFooter />
    </>
  );
}
