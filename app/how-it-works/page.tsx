import type { Metadata } from "next";
import { ShotTabs } from "@/components/shot-tabs";
import { Closing, SiteFooter, SiteHeader } from "@/components/site";
import { Inside } from "@/features/site-inside";
import { ProofLab } from "@/features/site-proof";
import { ALWAYS, STAGES } from "@/lib/content";
import howQuestion from "@/public/shots/how-question.webp";
import howRecord from "@/public/shots/how-record.webp";
import howSarvam from "@/public/shots/how-sarvam.webp";

export const metadata: Metadata = { title: "How it works", description: "How SAKSHAM turns one spoken sentence into finished, checked work without inventing facts." };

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
  "Mayura / Sarvam Translate": [2, 3, 4], "Bulbul": [2, 3], "Cowork": [1], "Content Studio": [4],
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
        <section className="screen screen-hero"><div className="wrap max-lg:pt-14">
          <div className="mb-14 grid items-end gap-x-12 gap-y-8 lg:mb-8 lg:grid-cols-12"><h1 className="h0 lg:col-span-7">Try to fool it.</h1><p className="text-xl text-soft lg:col-span-5 lg:text-lg">Language models are good at understanding people and poor at admitting what they do not know. So SAKSHAM lets the model read, and lets ordinary code decide what counts as a fact.</p></div>
          <ProofLab />
          <p className="mt-5 max-w-4xl text-muted">This is a small version of the check, running in your browser. The real one also reads number words, lakhs and crores, and the numerals of every script. Neither contains any AI, so there is nothing to talk round.</p>
        </div></section>

        <Inside />

        <section className="tone-coal screen border-t border-rule"><ShotTabs title="See it in the real product" text="These screens were taken from real requests, answered live by Sarvam. The names are examples." items={[
          { name: "Clarify", src: howQuestion, alt: "The workspace after a request for 20 office chairs. The customer and the quantity are filled in. The price box is empty, and the GST rate is marked as missing.", note: "Nobody mentioned a price, so the box stays empty and SAKSHAM asks." },
          { name: "Verify", src: howRecord, alt: "The full record of a finished client proposal: the original request, three completed steps, and each fact beside the words that prove it.", note: "The record shows what you asked, what was known and why, and every check that ran." },
          { name: "Count", src: howSarvam, alt: "The Sarvam page in the app, with a card for each product and counts of requests that worked, requests that failed and the average time.", note: "Every request to Sarvam made for one account, including the ones that failed." },
        ]} /></section>

        <section className="screen relative lg:bg-[linear-gradient(90deg,var(--color-coal)_50%,var(--color-chalk)_50%)]">
          <h2 className="sr-only">Who decides what</h2>
          <div className="wrap grid lg:grid-cols-2 lg:pb-5">
            <p aria-hidden className="hx">The model reads</p><p aria-hidden className="hx pb-10 lg:pb-0 lg:pl-16 lg:text-obsidian">The code decides</p>
          </div>
          <dl className="wrap">{ROLES.map(([q, m, c]) => (
            <div key={q} className="grid border-t border-line py-7 lg:grid-cols-2 lg:border-0 lg:py-0">
              <dt className="text-xl font-semibold tracking-tight lg:col-start-1 lg:border-t lg:border-line lg:pt-2.5 lg:pr-16 lg:leading-snug">{q}</dt>
              <dd className="mt-1 text-lg text-muted lg:col-start-1 lg:mt-0 lg:pr-16 lg:pb-2.5 lg:text-base"><span className="lg:sr-only">Model: </span>{m}</dd>
              <dd className="mt-1 text-lg text-volt lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:flex lg:items-center lg:border-t lg:border-[#cfd1c3] lg:pl-16 lg:text-xl lg:font-semibold lg:tracking-tight lg:text-obsidian"><span className="lg:sr-only">Code: </span>{c}</dd>
            </div>
          ))}</dl>
        </section>

        <section id="sarvam" className="screen"><div className="wrap">
          <div className="grid items-end gap-x-12 gap-y-5 lg:grid-cols-12"><h2 className="hx lg:col-span-7">Ten Sarvam products, each with a real job</h2><p className="text-lg text-dim lg:col-span-5">The bar on each card shows which of the six stages it works in, from Ask to Verify. In the app you can see how many requests each one handled for you.</p></div>
          <ul className="narrow:-mx-2 mt-10 grid gap-3 sm:grid-cols-2 lg:mt-7 lg:grid-cols-5">{ALWAYS.map((p) => (
            <li key={p.name} className="flex flex-col rounded-xl border border-rule bg-card p-4"><h3 className="text-lg leading-tight font-semibold tracking-tight">{p.name}</h3><p className="mt-1.5 mb-3 text-[0.9rem] leading-snug text-dim">{p.text}</p>
              <span aria-hidden className="mt-auto grid grid-cols-6 gap-1">{STAGES.map((s, i) => <span key={s.name} className={`h-1.5 rounded-full ${WHERE[p.name].includes(i) ? "bg-volt" : "bg-line"}`} />)}</span><p className="mt-2 text-sm font-semibold text-hi">{WHERE[p.name].map((i) => STAGES[i].name).join(", ")}</p></li>
          ))}</ul>
        </div></section>

        <section className="tone-pale screen"><div className="wrap grid gap-x-12 gap-y-14 lg:grid-cols-12">
          <div className="lg:col-span-5"><h2 className="hx">When things go wrong</h2><p className="mt-6 max-w-md text-xl text-dim">Networks drop, scans blur and people change their minds. These cases were planned for.</p></div>
          <dl className="border-b border-rule lg:col-span-7">{CARE.map(([k, v]) => <div key={k} className="border-t border-rule py-8 lg:py-4"><dt className="text-2xl font-semibold tracking-tight">{k}</dt><dd className="mt-3 max-w-2xl text-lg text-dim lg:mt-1">{v}</dd></div>)}</dl>
        </div></section>
        <Closing title="Now try it for real." text="Leave something out on purpose and watch it ask." />
      </main>
      <SiteFooter />
    </>
  );
}
