import { Check, Mic } from "lucide-react";
import type { Metadata } from "next";
import { Shot } from "@/components/shot";
import { Closing, SiteFooter, SiteHeader } from "@/components/site";
import { ProofLab } from "@/features/site-proof";
import { PRODUCTS, STAGES } from "@/lib/content";
import howQuestion from "@/public/shots/how-question.webp";
import howRecord from "@/public/shots/how-record.webp";
import howSarvam from "@/public/shots/how-sarvam.webp";

export const metadata: Metadata = { title: "How it works", description: "How SAKSHAM turns one spoken sentence into finished, checked work without inventing facts." };

const TONES = ["tone-lime", "tone-lift", "tone-chalk", "tone-stone", "tone-coal", "tone-lime"];
const line = "flex items-center gap-3 border-t border-rule py-4 text-lg sm:text-xl";
const SCENES = [
  <div key="ask" className="flex h-full min-h-56 items-center gap-1.5 sm:gap-2">{[18, 34, 62, 40, 78, 96, 58, 84, 44, 70, 30, 52, 88, 64, 36, 74, 48, 26, 56, 38, 20, 12].map((h, i) => <span key={i} className="flex-1 rounded-full bg-obsidian" style={{ height: `${h * 0.6}%`, minHeight: h * 1.5 }} />)}<span className="ml-3 grid size-16 shrink-0 place-items-center rounded-full bg-obsidian text-volt"><Mic className="size-7" /></span></div>,
  <p key="understand" className="hy !leading-[1.6]">Make a <span className="proof">quotation</span> for <span className="proof">twenty</span> <span className="proof">office chairs</span></p>,
  <div key="clarify"><p className="w-fit rounded-2xl rounded-bl-none bg-volt px-6 py-4 text-2xl font-semibold sm:text-3xl">What is the price of one chair?</p><p className="mt-4 ml-auto w-fit rounded-2xl rounded-br-none bg-obsidian px-6 py-4 text-2xl font-semibold text-chalk sm:text-3xl">₹4,500</p></div>,
  <ul key="plan" className="border-b border-rule">{[["Office chair, 20 × ₹4,500", "₹90,000"], ["GST 18%", "₹16,200"], ["Total", "₹1,06,200"]].map(([k, v]) => <li key={k} className={`${line} justify-between last:font-bold`}><span>{k}</span><span className="tabular-nums">{v}</span></li>)}</ul>,
  <ul key="execute" className="border-b border-rule">{[["Work out the totals", 100], ["Create the PDF", 100], ["Create the spreadsheet", 45]].map(([k, v]) => <li key={k} className="border-t border-rule py-4 text-lg sm:text-xl">{k}<span className="mt-3 block h-1.5 rounded-full bg-line"><span className="block h-1.5 rounded-full bg-volt" style={{ width: `${v}%` }} /></span></li>)}</ul>,
  <ul key="verify" className="border-b border-rule">{["The PDF opens", "Every price is inside it", "The total matches, worked out a second way"].map((k) => <li key={k} className={`${line} font-semibold`}><span className="grid size-8 shrink-0 place-items-center rounded-full bg-obsidian text-volt"><Check className="size-4" strokeWidth={4} /></span>{k}</li>)}</ul>,
];
const ROLES = [
  ["Which job is this?", "Two models read it. Prism settles a disagreement.", "Allows only the ten listed jobs"],
  ["What are the details?", "Suggests them, with a quote for each", "Checks each quote against your words"],
  ["What is missing?", "Not involved", "Compares the details with what the job needs"],
  ["What is the total?", "Not involved", "Decimal arithmetic, worked out twice"],
  ["When does each task fall?", "Not involved", "Fits the work into your dates and hours"],
  ["What should the text say?", "One model writes and another reviews", "Marks any figure you did not supply"],
  ["Is it finished?", "Prism gives its opinion", "Opens the files and reads the tasks back"],
];
/** The stages each product takes part in, by position in STAGES. */
const WHERE: Record<string, number[]> = {
  "Saaras": [0], "Dictate": [0], "Document AI": [0], "Sarvam 105B": [1, 4], "Token Factory": [1, 4], "Sarvam Prism": [1, 5],
  "Mayura / Sarvam Translate": [2, 3, 4], "Bulbul": [2, 3],
};
const CARE = [
  ["If Sarvam is busy", "Safe requests are tried again after a growing pause. If the main model is still unavailable, a Token Factory model takes over. You never lose what you have typed."],
  ["If a step fails", "Finished steps are kept. “Try again” continues from the one that failed, so nothing is made twice."],
  ["If a document is hard to read", "Details from scans are marked “please check” and shown before you approve."],
  ["If a translation changes a number", "The translation is thrown away and you see the original text."],
  ["If your dates do not fit", "A finish date before the start date is caught, and you are asked to change it."],
];

export default function Page() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="overflow-x-clip">
        <section className="wrap pt-36 pb-24 sm:pt-44 lg:pb-40">
          <h1 className="h0">Try to fool it.</h1>
          <p className="mt-8 mb-16 max-w-2xl text-xl text-soft sm:text-2xl lg:mb-24">Language models are good at understanding people and poor at admitting what they do not know. So SAKSHAM lets the model read, and lets ordinary code decide what counts as a fact.</p>
          <ProofLab />
          <p className="mt-6 max-w-2xl text-muted">This is a small version of the check, running in your browser. The real one also reads number words, lakhs and crores, and the numerals of every script. Neither contains any AI, so there is nothing to talk round.</p>
        </section>

        <section id="stages" className="border-t border-rule"><div className="wrap band">
          <h2 className="hx max-w-[12ch]">Six stages, all in the open</h2>
          <p className="mt-6 mb-16 max-w-xl text-xl text-dim lg:mb-24">Every job takes the same path. You can see where it is, what it knows and what it is about to do.</p>
          <ol className="space-y-5">{STAGES.map((s, i) => (
            <li key={s.name} className={`${TONES[i]} grid gap-x-16 gap-y-10 rounded-2xl p-7 sm:p-12 lg:min-h-[32rem] lg:grid-cols-2 lg:p-16 [@media(min-width:64rem)_and_(min-height:44rem)]:sticky [@media(min-width:64rem)_and_(min-height:44rem)]:top-20`}>
              <div className="flex flex-col"><h3 className="hx">{s.name}</h3><p className="mt-4 text-xl font-semibold sm:text-2xl">{s.short}</p><p className="mt-6 max-w-lg text-lg text-dim lg:mt-auto">{s.long}</p></div>
              <div className="flex flex-col justify-center">{SCENES[i]}</div>
            </li>
          ))}</ol>
        </div></section>

        <section className="tone-coal"><div className="wrap band">
          <h2 className="hx max-w-[14ch]">The same path, in the real product</h2>
          <p className="mt-6 mb-14 max-w-xl text-xl text-dim lg:mb-20">These screens were taken from real requests, answered live by Sarvam. The names are examples.</p>
          <Shot src={howQuestion} alt="The workspace after a request for 20 office chairs. The customer and the quantity are filled in. The price box is empty, and the GST rate is marked as missing." note="Clarify. Nobody mentioned a price, so the box stays empty and SAKSHAM asks." />
          <Shot src={howRecord} className="mt-16 lg:mt-24" alt="The full record of a finished client proposal: the original request, three completed steps, and each fact beside the words that prove it." note="Verify. When the work is done, the record shows what you asked, what was known and why, and every check that ran." />
        </div></section>

        <section className="relative lg:bg-[linear-gradient(90deg,var(--color-coal)_50%,var(--color-chalk)_50%)]">
          <h2 className="sr-only">Who decides what</h2>
          <div className="wrap grid lg:grid-cols-2 lg:py-36">
            <p aria-hidden className="hx pt-24 lg:pt-0">The model reads</p><p aria-hidden className="hx pb-10 lg:pb-0 lg:pl-16 lg:text-obsidian">The code decides</p>
          </div>
          <dl className="wrap pb-24 lg:pb-36">{ROLES.map(([q, m, c]) => (
            <div key={q} className="grid border-t border-line py-7 lg:grid-cols-2 lg:border-0 lg:py-0">
              <dt className="text-xl font-semibold tracking-tight lg:col-start-1 lg:border-t lg:border-line lg:pt-7 lg:pr-16">{q}</dt>
              <dd className="mt-1 text-lg text-muted lg:col-start-1 lg:mt-0 lg:pr-16 lg:pb-7"><span className="lg:sr-only">Model: </span>{m}</dd>
              <dd className="mt-1 text-lg text-volt lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:flex lg:items-center lg:border-t lg:border-[#cfd1c3] lg:pl-16 lg:text-2xl lg:font-semibold lg:tracking-tight lg:text-obsidian"><span className="lg:sr-only">Code: </span>{c}</dd>
            </div>
          ))}</dl>
        </section>

        <section id="sarvam" className="scroll-mt-16"><div className="wrap band">
          <h2 className="hx max-w-[14ch]">Eight Sarvam products, each with a real job</h2>
          <p className="mt-6 mb-16 max-w-xl text-xl text-dim lg:mb-24">Here is where each one works. In the app you can see how many requests it handled for you, including the ones that failed.</p>
          <div aria-hidden className="mb-3 hidden grid-cols-12 gap-x-12 lg:grid"><div className="col-span-7 col-start-6 grid grid-cols-6">{STAGES.map((s) => <span key={s.name} className="text-dim">{s.name}</span>)}</div></div>
          <ul className="border-b border-rule">{PRODUCTS.map((p) => (
            <li key={p.name} className="grid items-center gap-x-12 gap-y-4 border-t border-rule py-7 lg:grid-cols-12">
              <div className="lg:col-span-5"><h3 className="text-2xl font-semibold tracking-tight">{p.name}</h3><p className="mt-1 text-dim">{p.text}</p></div>
              <div className="lg:col-span-7"><p className="text-hi lg:sr-only">{WHERE[p.name].map((i) => STAGES[i].name).join(", ")}</p>
                <div aria-hidden className="hidden h-12 grid-cols-6 lg:grid">{STAGES.map((s, i) => <span key={s.name} className="flex items-center border-l border-rule">{WHERE[p.name].includes(i) && <span className="h-12 w-full bg-volt" />}</span>)}</div></div>
            </li>
          ))}</ul>
          <Shot src={howSarvam} className="mt-16 lg:mt-24" alt="The Sarvam page in the app, with a card for each of the eight products and counts of requests that worked, requests that failed and the average time." note="The same list inside the app, counting the real requests made for one account." />
        </div></section>

        <section className="tone-pale"><div className="wrap band grid gap-x-12 gap-y-14 lg:grid-cols-12">
          <div className="lg:sticky lg:top-28 lg:col-span-5 lg:self-start"><h2 className="hx">When things go wrong</h2><p className="mt-6 max-w-md text-xl text-dim">Networks drop, scans blur and people change their minds. These cases were planned for.</p></div>
          <dl className="border-b border-rule lg:col-span-7">{CARE.map(([k, v]) => <div key={k} className="border-t border-rule py-8"><dt className="text-2xl font-semibold tracking-tight sm:text-3xl">{k}</dt><dd className="mt-3 max-w-xl text-lg text-dim">{v}</dd></div>)}</dl>
        </div></section>
        <Closing title="Now try it for real." text="Leave something out on purpose and watch it ask." />
      </main>
      <SiteFooter />
    </>
  );
}
