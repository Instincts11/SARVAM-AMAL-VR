import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Closing, SiteFooter, SiteHeader } from "@/components/site";
import { JobIndex, Story } from "@/features/site-home";
import { Strands } from "@/features/site-strands";
import { FAQ, PEOPLE, slug } from "@/lib/content";
import { LANGUAGES, LETTERS, langTag } from "@/lib/languages";
import workspace from "@/public/shots/workspace.png";

const PROMISES = [
  ["It asks before it acts.", "The plan lists every step and the exact total. No file, task or reminder exists until you approve."],
  ["It never invents a figure.", "A price you did not give becomes a question. The check is plain code with no AI in it."],
  ["It cannot contact anyone.", "SAKSHAM has no access to your email, contacts or phone. It writes the message, and you send it."],
];

export default function Landing() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="overflow-x-clip">
        <section className="relative pt-28 sm:pt-32">
          <div className="wrap"><h1 className="h0">Your intentions <br className="hidden sm:block" />deserve execution.</h1></div>
          <div className="relative mt-8 lg:mt-4">
            <div className="absolute inset-x-0 top-0 h-72 sm:h-96 lg:h-full"><Strands /></div>
            <div className="wrap relative grid gap-x-12 pt-64 sm:pt-80 lg:min-h-[25rem] lg:grid-cols-12 lg:items-center lg:pt-0">
              <figure className="paper pointer-events-none p-6 shadow-[0_30px_80px_-20px_rgb(0_0_0/0.8)] sm:p-8 lg:col-span-5 lg:col-start-8" aria-label="A quotation being written from a spoken Malayalam request. The customer, the item and the quantity are filled in. The price was not mentioned, so SAKSHAM asks for it.">
                <div className="flex items-baseline justify-between gap-4"><p className="text-2xl font-bold tracking-tight">Quotation</p><p lang="ml" className="font-semibold">രവി ട്രേഡേഴ്സ്</p></div>
                <table className="mt-5 w-full text-left"><thead className="border-b-2 border-obsidian text-sm"><tr><th className="pb-1">Item</th><th className="pb-1 text-right">Qty</th><th className="pb-1 text-right">Price each</th></tr></thead>
                  <tbody><tr className="border-b border-obsidian/20"><td lang="ml" className="py-3">ഓഫീസ് കസേരകൾ</td><td className="text-right">20</td><td className="py-3"><span className="gap-mark float-right w-20">?</span></td></tr></tbody></table>
                <p className="mt-5 ml-auto w-fit rounded-xl rounded-br-none bg-volt px-5 py-3 text-lg font-semibold"><span lang="ml">ഒരു കസേരയുടെ വില എത്രയാണ്?</span><span className="block text-sm font-medium">What is the price of one chair?</span></p>
              </figure>
            </div>
          </div>
          <div className="wrap grid items-end gap-x-12 gap-y-8 pt-10 pb-20 lg:grid-cols-12 lg:pt-6 lg:pb-16">
            <p className="text-xl text-soft [text-wrap:pretty] sm:text-2xl lg:col-span-7">Say what you need, in your own language. SAKSHAM asks for what is missing, shows you a plan, does the work and checks the result.</p>
            <div className="flex flex-wrap gap-3 lg:col-span-5 lg:justify-end"><Link href="/workspace" className="btn btn-main btn-lg">Get started</Link><Link href="/how-it-works" className="btn btn-quiet btn-lg">See how it works</Link></div>
          </div>
        </section>

        <section id="product" className="tone-lime"><div className="wrap pt-24 pb-16 sm:pt-32 lg:pt-44 lg:pb-0">
          <h2 className="h0 max-w-[12ch]">A guess can cost you a customer.</h2>
          <p className="mt-8 max-w-xl text-xl text-dim sm:text-2xl lg:mt-12">Follow one ordinary request from a spoken sentence to a finished file. The figures are examples.</p>
          <Story />
        </div></section>

        <section id="jobs" className="scroll-mt-16"><div className="wrap band">
          <h2 className="hx max-w-[13ch]">Ten jobs it finishes, not just talks about</h2>
          <p className="mt-6 mb-16 max-w-xl text-xl text-dim lg:mb-24">Each one ends with something you can use: a file, a set of tasks, a message or a reminder. Choose one to start it.</p>
          <JobIndex />
        </div></section>

        <section className="tone-coal overflow-hidden"><div className="wrap pt-24 sm:pt-32 lg:pt-44">
          <div className="grid items-end gap-x-12 gap-y-6 lg:grid-cols-12"><h2 className="hx lg:col-span-8">Everything it knows, beside your words</h2><p className="text-lg text-dim lg:col-span-4">This is the real workspace, with a quotation waiting for approval. On the right, each fact shows where it came from: your words, your answer, a document or an assumption.</p></div>
          <Image src={workspace} alt="The SAKSHAM workspace. In the middle, a plan with a total of ₹1,06,200 waits for approval. On the right, each fact is listed with where it came from." placeholder="blur" sizes="(min-width: 1536px) 1440px, 96vw" className="settle mt-14 h-auto w-[180%] max-w-none rounded-t-2xl border border-b-0 border-edge sm:w-full lg:mt-20" />
        </div></section>

        <section id="languages" className="tone-chalk scroll-mt-16"><div className="wrap band">
          <h2 className="hx max-w-[14ch]">Speak the language you think in</h2>
          <ul className="mt-14 grid grid-cols-4 items-baseline gap-x-6 gap-y-8 lg:mt-20 lg:flex lg:justify-between">{LANGUAGES.map(([c, n], i) => <li key={c} lang={langTag(c)} className="text-center"><span aria-hidden className="block text-[clamp(3.6rem,7.4vw,8rem)] leading-[1.15] font-medium">{LETTERS[i]}</span><span className="text-dim">{n}</span></li>)}</ul>
          <div className="mt-14 flex flex-wrap items-end justify-between gap-8 border-t border-rule pt-8 lg:mt-20"><p className="max-w-2xl text-xl text-dim">Eleven languages, ten scripts. You can speak, read, listen and get your documents in any of them, and mix English in when you like.</p><Link href="/languages" className="btn btn-lg bg-obsidian text-chalk hover:bg-lift">Hear each one speak</Link></div>
        </div></section>

        <section id="uses" className="py-24 sm:py-32 lg:py-44">
          <div className="wrap mb-14 flex flex-wrap items-end justify-between gap-8 lg:mb-20"><h2 className="hx max-w-[12ch]">Useful on an ordinary Tuesday</h2><Link href="/use-cases" className="link text-lg">Read the whole day</Link></div>
          <ul tabIndex={0} aria-label="Seven people through one day" className="flex snap-x scroll-px-5 overflow-x-auto px-5 pb-4 [scrollbar-color:var(--color-edge)_transparent] sm:scroll-px-8 sm:px-8 lg:scroll-px-12 lg:px-12">{PEOPLE.map((p) => (
            <li key={p.who} className="w-[19rem] shrink-0 snap-start sm:w-[23rem]"><Link href={`/use-cases#${slug(p.who)}`} className={`tone-${p.tone} group flex h-[27rem] flex-col p-7 sm:h-[31rem] ${p.tone === "obsidian" ? "border border-rule" : ""}`}>
              <span className="figure text-6xl sm:text-7xl">{p.time}</span><span className="mt-2 text-lg text-dim">{p.who}</span>
              <span className="mt-auto text-3xl leading-[1.1] font-semibold tracking-tight text-balance">{p.title}</span><ArrowRight aria-hidden className="mt-6 size-7 transition-transform group-hover:translate-x-2" />
            </Link></li>
          ))}</ul>
        </section>

        <section id="trust" className="border-t border-rule"><div className="wrap band">
          <ul>{PROMISES.map(([k, v]) => <li key={k} className="settle grid items-baseline gap-x-12 gap-y-4 border-b border-rule py-12 first:pt-0 lg:grid-cols-12 lg:py-16"><h2 className="hx lg:col-span-8">{k}</h2><p className="text-lg text-dim lg:col-span-4">{v}</p></li>)}</ul>
          <Link href="/trust" className="btn btn-quiet btn-lg mt-14">See how each promise is kept</Link>
        </div></section>

        <section id="questions" className="tone-coal scroll-mt-16"><div className="wrap band grid gap-x-12 gap-y-14 lg:grid-cols-12">
          <h2 className="hx lg:col-span-5">Good questions</h2>
          <div className="border-b border-rule lg:col-span-7">{FAQ.map(([q, a]) => (
            <details key={q} className="group border-t border-rule"><summary className="flex list-none items-center justify-between gap-6 py-6 text-xl font-semibold tracking-tight sm:text-2xl [&::-webkit-details-marker]:hidden">{q}<span aria-hidden className="text-4xl leading-none font-normal text-dim transition-transform duration-300 group-open:rotate-45 group-open:text-hi">+</span></summary><p className="max-w-2xl pb-8 text-lg text-dim">{a}</p></details>
          ))}</div>
        </div></section>

        <Closing title="What have you been putting off?" text="No account needed. If something is missing, you will be asked for it." />
      </main>
      <SiteFooter />
    </>
  );
}
