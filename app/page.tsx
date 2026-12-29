import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Closing, SiteFooter, SiteHeader, Split } from "@/components/site";
import { HeroScene, LanguageDemo, Problems, Walkthrough } from "@/features/landing";
import { FAQ, JOBS, PEOPLE, PRODUCTS, STAGES, TRUST } from "@/lib/content";
import { LANGUAGES } from "@/lib/languages";
import workspace from "@/public/shots/workspace.png";

const lang = (code: string) => (code === "od-IN" ? "or" : code.slice(0, 2));
const start = (ask: string) => `/workspace?q=${encodeURIComponent(ask)}`;

function QuotationArt() {
  return (
    <div aria-hidden className="mt-auto translate-y-8 rounded-t-xl bg-chalk px-6 pt-5 pb-12 text-sm text-obsidian tabular-nums transition-transform duration-300 group-hover:translate-y-4">
      <div className="flex justify-between border-b-2 border-obsidian pb-2 font-bold"><span>Office chair × 20</span><span>₹90,000</span></div>
      <div className="flex justify-between pt-2"><span>GST 18%</span><span>₹16,200</span></div>
      <div className="flex justify-between pt-1 text-lg font-bold"><span>Total</span><span>₹1,06,200</span></div>
    </div>
  );
}

function StudyArt() {
  const days = [[2, 1], [1, 2], [2, 1], [1, 1], [2, 1], [1, 2], [0, 0], [2, 1], [1, 2], [2, 1], [1, 1], [2, 1], [1, 2], [0, 0]];
  return (
    <div aria-hidden className="mt-auto grid translate-y-2 grid-cols-7 gap-1.5 pb-8">
      {days.map(([a, b], i) => <span key={i} className="flex h-16 flex-col justify-end gap-1 rounded-md bg-obsidian p-1.5">{a > 0 && <><span className="rounded-sm bg-volt" style={{ height: `${a * 14}px` }} /><span className="rounded-sm bg-edge" style={{ height: `${b * 8}px` }} /></>}</span>)}
    </div>
  );
}

export default function Landing() {
  const [quotation, study, ...rest] = JOBS;
  return (
    <>
      <SiteHeader />
      <main id="main" className="overflow-x-clip">
        <section className="wrap pt-32 pb-20 sm:pt-40 lg:pb-28">
          <h1 className="h0">Your intentions <br className="hidden sm:block" />deserve execution.</h1>
          <div className="mt-8 mb-14 grid items-end gap-x-12 gap-y-8 lg:mb-16 lg:grid-cols-12">
            <p className="lead lg:col-span-6">Say what you need, in your own language. SAKSHAM asks for what is missing, shows you a plan, does the work, and checks the result.</p>
            <div className="flex flex-wrap gap-3 lg:col-span-6 lg:justify-end"><Link href="/workspace" className="btn btn-main btn-lg">Get started</Link><Link href="/how-it-works" className="btn btn-quiet btn-lg">See how it works</Link></div>
          </div>
          <HeroScene />
        </section>

        <section aria-label="Languages" className="border-y border-line"><ul className="wrap flex flex-wrap justify-between gap-x-8 gap-y-3 py-7 text-lg text-muted">{LANGUAGES.map(([c, n]) => <li key={c} lang={lang(c)}>{n}</li>)}</ul></section>

        <Split title="The work is small. The delay is not." intro="Most things we put off would take twenty minutes. They wait because the form is in another language, the template is on another computer, or the first line is hard to write.">
          <Problems />
        </Split>

        <section id="product" className="scroll-mt-16 border-y border-line bg-coal"><div className="wrap band">
          <div className="mb-14 grid gap-x-12 gap-y-6 lg:grid-cols-12"><h2 className="hx lg:col-span-7">A guess can cost you a customer</h2><p className="lead lg:col-span-5 lg:self-end">Ask an ordinary assistant for a quotation and it may fill in a price. SAKSHAM must find each fact in your words, or ask you for it. Follow one request through.</p></div>
          <Walkthrough />
          <p className="mt-6 text-sm text-muted">An illustration with sample figures.</p>
        </div></section>

        <section id="jobs" className="scroll-mt-16"><div className="wrap band">
          <div className="mb-14 grid gap-x-12 gap-y-6 lg:grid-cols-12"><h2 className="hx lg:col-span-7">Ten jobs it finishes, not just talks about</h2><p className="lead lg:col-span-5 lg:self-end">Each one ends with something you can use: a file, a set of tasks, a message or a reminder.</p></div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[[quotation, <QuotationArt key="q" />], [study, <StudyArt key="s" />]].map(([job, art]) => { const j = job as typeof quotation; return (
              <Link key={j.key} href={start(j.ask)} className="panel settle group flex min-h-[27rem] flex-col overflow-hidden px-6 pt-6 transition-colors hover:border-edge hover:bg-lift sm:col-span-2 sm:px-8 sm:pt-8">
                <h3 className="text-3xl font-semibold tracking-tight">{j.name}</h3><p className="mt-3 mb-8 max-w-md text-soft">{j.about}</p>{art as React.ReactNode}
              </Link>
            ); })}
            {rest.map((j) => (
              <Link key={j.key} href={start(j.ask)} className="panel settle group flex flex-col p-6 transition-colors hover:border-edge hover:bg-lift">
                <h3 className="text-xl font-semibold tracking-tight">{j.name}</h3><p className="mt-2 mb-6 text-muted">{j.about}</p><span className="mt-auto flex items-center gap-2 font-semibold text-volt">Try it<ArrowRight className="size-4 transition-transform group-hover:translate-x-1" /></span>
              </Link>
            ))}
          </div>
        </div></section>

        <Split id="how" className="border-t border-line" title="Six stages, all in the open" intro="You can see where a task is, what it knows and what it is about to do. You can stop it at any point.">
          <ol>{STAGES.map((s, i) => (
            <li key={s.name} className="settle grid grid-cols-[3rem_1fr] gap-x-6 border-t border-line py-8 last:border-b sm:grid-cols-[5rem_1fr]">
              <span className="figure text-4xl text-volt sm:text-5xl">{i + 1}</span>
              <div><h3 className="text-2xl font-semibold tracking-tight">{s.name}</h3><p className="mt-1 text-lg text-chalk">{s.short}</p><p className="mt-3 max-w-xl text-muted">{s.long}</p></div>
            </li>
          ))}</ol>
        </Split>

        <section className="border-t border-line bg-coal"><div className="wrap band">
          <div className="mb-12 grid gap-x-12 gap-y-6 lg:grid-cols-12"><h2 className="hx lg:col-span-7">Everything it knows, beside your words</h2><p className="lead lg:col-span-5 lg:self-end">This is the workspace with a quotation ready for approval. The total is there before the document exists.</p></div>
          <Image src={workspace} alt="The SAKSHAM workspace. On the left, a plan with a total of ₹1,06,200 waits for approval. On the right, each fact is listed with where it came from." placeholder="blur" sizes="(min-width: 1312px) 1216px, 95vw" className="settle h-auto w-full rounded-2xl border border-line" />
          <div className="mt-10 grid gap-x-12 gap-y-8 sm:grid-cols-3">{[["The conversation", "Speak, type or attach a document. Replies can be read aloud in your language."], ["The plan", "Steps you can switch off, details you can change, and exact figures."], ["What I know", "Each fact shows its source: your words, your answer, a document or an assumption."]].map(([k, v]) => <div key={k}><h3 className="h3">{k}</h3><p className="mt-1 text-muted">{v}</p></div>)}</div>
        </div></section>

        <section id="sarvam" className="scroll-mt-16"><div className="wrap band">
          <div className="mb-14 grid gap-x-12 gap-y-6 lg:grid-cols-12"><h2 className="hx lg:col-span-7">Eight Sarvam products, each with a real job</h2><p className="lead lg:col-span-5 lg:self-end">One listens, one writes, another checks the writer. The app shows how many requests each one handled for you, including those that failed.</p></div>
          <ul className="border-b border-line">{PRODUCTS.map((p) => (
            <li key={p.name} className="grid gap-x-12 gap-y-1 border-t border-line py-6 md:grid-cols-12 md:items-baseline"><h3 className="text-xl font-semibold tracking-tight md:col-span-3">{p.name}</h3><p className="font-semibold text-volt md:col-span-3">{p.job}</p><p className="text-muted md:col-span-6">{p.text}</p></li>
          ))}</ul>
        </div></section>

        <Split id="uses" className="border-t border-line" title="Useful on an ordinary Tuesday" intro="A shop, a classroom, a field, a desk. The same six stages, for very different work.">
          <ul className="border-b border-line">{PEOPLE.map((p) => (
            <li key={p.who} className="border-t border-line"><Link href={start(p.ask)} className="group grid gap-x-6 gap-y-1 py-6 sm:grid-cols-[9rem_1fr_auto] sm:items-baseline"><span className="text-muted">{p.who}</span><span className="text-xl font-semibold tracking-tight transition-colors group-hover:text-volt sm:text-2xl">“{p.ask}”</span><ArrowRight aria-hidden className="hidden size-5 self-center text-muted transition group-hover:translate-x-1 group-hover:text-volt sm:block" /></Link></li>
          ))}</ul>
          <Link href="/use-cases" className="link mt-8 inline-block">Read each story</Link>
        </Split>

        <section id="languages" className="on-volt scroll-mt-16 bg-volt text-obsidian"><div className="wrap band">
          <div className="mb-14 grid gap-x-12 gap-y-6 lg:grid-cols-12"><h2 className="hx lg:col-span-7">Speak the language you think in</h2><p className="text-lg sm:text-xl lg:col-span-5 lg:self-end">Choose one. Mayura translates a greeting and Bulbul says it aloud, live.</p></div>
          <LanguageDemo />
        </div></section>

        <section id="trust" className="scroll-mt-16"><div className="wrap band">
          <div className="mb-14 grid gap-x-12 gap-y-6 lg:grid-cols-12"><h2 className="hx lg:col-span-7">You stay in charge</h2><p className="lead lg:col-span-5 lg:self-end">Handing over work should not mean handing over control. <Link href="/trust" className="link">Read how your data is handled</Link></p></div>
          <dl className="grid gap-x-12 sm:grid-cols-2 lg:grid-cols-3">{TRUST.map((x) => <div key={x.title} className="settle border-t border-line py-8"><dt className="text-xl font-semibold tracking-tight">{x.title}</dt><dd className="mt-2 text-muted">{x.text}</dd></div>)}</dl>
        </div></section>

        <Split id="questions" className="border-t border-line" title="Questions people ask">
          <div className="border-b border-line">{FAQ.map(([q, a]) => (
            <details key={q} className="group border-t border-line"><summary className="flex list-none items-center justify-between gap-6 py-6 text-xl font-semibold tracking-tight [&::-webkit-details-marker]:hidden">{q}<span aria-hidden className="text-3xl leading-none font-normal text-muted transition-transform group-open:rotate-45 group-open:text-volt">+</span></summary><p className="max-w-2xl pb-7 text-soft">{a}</p></details>
          ))}</div>
        </Split>

        <Closing title="What have you been putting off?" text="Try it as a guest. It takes one sentence to begin." />
      </main>
      <SiteFooter />
    </>
  );
}
