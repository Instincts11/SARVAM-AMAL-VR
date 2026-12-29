import type { Metadata } from "next";
import { Closing, PageHero, SiteFooter, SiteHeader, Split } from "@/components/site";
import { PRODUCTS, STAGES } from "@/lib/content";

export const metadata: Metadata = { title: "How it works", description: "How SAKSHAM turns one spoken sentence into finished, checked work without inventing facts." };

const EXAMPLE = [
  ["Item", "Office chair", "twenty office chairs", true, "Kept"],
  ["Quantity", "20", "twenty office chairs", true, "Kept. “Twenty” and 20 are the same number."],
  ["Price each", "₹3,999", "none", false, "Dropped. No price was mentioned, so you are asked."],
  ["Customer", "Acme Ltd", "Acme Ltd", false, "Dropped. Those words are not in the request."],
] as const;
const ROLES = [
  ["Which job is this?", "Two models read it, and Prism settles a disagreement", "Only the ten listed jobs are allowed"],
  ["What are the details?", "Sarvam 105B suggests, with a quote for each", "Checks each quote against your words"],
  ["What is missing?", "Not involved", "Compares the details with what the job needs"],
  ["What is the total?", "Not involved", "Decimal arithmetic, worked out twice"],
  ["When does each task fall?", "Not involved", "Fits the work into your dates and hours"],
  ["What should the text say?", "Sarvam 105B writes, another model reviews", "Marks any figure you did not supply"],
  ["Is it finished?", "Prism gives its opinion", "Opens files and reads tasks back"],
];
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
        <PageHero title="From a sentence to finished work"><p>Language models are good at understanding people and poor at admitting what they do not know. SAKSHAM lets the model read, and lets ordinary code decide what counts as a fact.</p></PageHero>

        <section className="border-y border-line bg-coal"><div className="wrap band">
          <div className="mb-12 grid gap-x-12 gap-y-6 lg:grid-cols-12"><h2 className="hx lg:col-span-7">One request, four claims</h2><p className="lead lg:col-span-5 lg:self-end">Someone says: “Make a quotation for twenty office chairs.” Suppose the model replies with the four details below.</p></div>
          <table className="compare">
            <thead className="text-muted"><tr>{["Detail", "The model says", "Its evidence", "What the code decides"].map((h) => <th key={h} className="font-medium">{h}</th>)}</tr></thead>
            <tbody>{EXAMPLE.map(([k, v, e, ok, why]) => <tr key={k}><th scope="row" className="font-medium text-muted">{k}</th><td className={`text-xl font-semibold ${ok ? "" : "text-muted line-through decoration-bad decoration-2"}`}>{v}</td><td>{ok ? <span className="proof">{e}</span> : <span className="text-muted">{e}</span>}</td><td className={`${ok ? "text-volt" : "text-warn"}`}>{why}</td></tr>)}</tbody>
          </table>
          <p className="mt-8 max-w-2xl text-muted">The check compares text, digits, Indian numerals and number words. It contains no AI, so it cannot be talked into anything.</p>
        </div></section>

        <Split title="The six stages in detail" intro="Every job follows the same path. You can open the full record of a task later and see each stage with its time.">
          <ol>{STAGES.map((s, i) => <li key={s.name} className="settle grid grid-cols-[3rem_1fr] gap-x-6 border-t border-line py-8 last:border-b sm:grid-cols-[5rem_1fr]"><span className="figure text-4xl text-volt sm:text-5xl">{i + 1}</span><div><h3 className="text-2xl font-semibold tracking-tight">{s.name}</h3><p className="mt-3 max-w-xl text-lg text-soft">{s.long}</p></div></li>)}</ol>
        </Split>

        <section className="border-t border-line"><div className="wrap band">
          <div className="mb-12 grid gap-x-12 gap-y-6 lg:grid-cols-12"><h2 className="hx lg:col-span-7">Who decides what</h2><p className="lead lg:col-span-5 lg:self-end">Models handle language. Code handles facts, money, dates and permission.</p></div>
          <table className="compare">
            <thead><tr className="text-muted"><th className="font-medium">Question</th><th className="font-medium">The model</th><th className="font-medium text-volt">The code</th></tr></thead>
            <tbody>{ROLES.map(([q, m, c]) => <tr key={q}><th scope="row" className="text-lg font-semibold">{q}</th><td className="text-muted">{m}</td><td>{c}</td></tr>)}</tbody>
          </table>
        </div></section>

        <Split className="border-t border-line bg-coal" title="Sarvam, end to end" intro="Eight products take part. Each request is logged with the product, the time it took and whether it worked.">
          <ul className="border-b border-line">{PRODUCTS.map((p) => <li key={p.name} className="settle grid gap-x-8 gap-y-2 border-t border-line py-6 sm:grid-cols-[14rem_1fr]"><div><h3 className="text-xl font-semibold tracking-tight">{p.name}</h3><p className="font-mono text-sm break-all text-muted">{p.model}</p></div><p className="text-soft">{p.text}</p></li>)}</ul>
        </Split>

        <Split className="border-t border-line" title="When things go wrong" intro="Networks drop, scans blur and people change their minds. These cases were planned for.">
          <dl className="border-b border-line">{CARE.map(([k, v]) => <div key={k} className="border-t border-line py-6"><dt className="text-xl font-semibold tracking-tight">{k}</dt><dd className="mt-2 max-w-xl text-muted">{v}</dd></div>)}</dl>
        </Split>
        <Closing title="See it with your own request" text="Leave something out on purpose and watch it ask." />
      </main>
      <SiteFooter />
    </>
  );
}
