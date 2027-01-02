import { Ban, BellRing, Calculator, CalendarRange, Check, Equal, FileSpreadsheet, FileText, FileType, ListPlus, PenLine, X } from "lucide-react";
import type { ReactNode } from "react";

/** What happens to a request inside the engine. The figures and the draft were run through the real checks. */

const READERS = [
  ["Sarvam 105B", "First reader", "Quotation"], ["Token Factory", "Second reader", "Invoice"], ["Sarvam Prism", "Referee", "Quotation"],
];
const NUMBERS: [string, string, boolean][] = [["twenty", "20", true], ["४५००", "4,500", true], ["2.5 lakh", "2,50,000", true], ["about four thousand", "3,999", false]];
const SOURCES: [string, string, string, string][] = [
  ["Your words", "Quantity", "20", "You said “twenty”, and the record keeps the quote."],
  ["You answered", "Price each", "₹4,500", "It was missing, you were asked, and you typed it."],
  ["I worked this out", "Finish by", "Friday, 1 January", "You said “this Friday”. The date is shown for you to check."],
  ["Assumption", "Valid for", "15 days", "A small default. Change it before you approve."],
  ["From your document", "Customer", "Ravi Traders", "Read from a scan, so it says “please check”."],
  ["Missing", "GST rate", "", "Nobody mentioned it. The box stays empty and you are asked."],
];
const TOOLS = [
  [Calculator, "Calculate totals", "With your figures"], [CalendarRange, "Build a timetable", "With your dates"],
  [PenLine, "Write a draft", "From your details, using Sarvam"], [ListPlus, "Add tasks", "To your account"],
  [BellRing, "Set reminders", "In your account"], [FileText, "Make a PDF", "Saved to your account"],
  [FileType, "Make a Word file", "Saved to your account"], [FileSpreadsheet, "Make a spreadsheet", "Saved to your account"],
] as const;

function Part({ tone, title, text, children }: { tone: string; title: string; text: string; children: ReactNode }) {
  return (
    <section className={`${tone} screen`}><div className="wrap">
      <div className="grid items-end gap-x-14 gap-y-5 lg:grid-cols-12"><h2 className="hx lg:col-span-7">{title}</h2><p className="text-lg text-dim lg:col-span-5">{text}</p></div>
      <div className="mt-12 lg:mt-10">{children}</div>
    </div></section>
  );
}
const receipt = "flex justify-between gap-6 border-b border-rule py-3.5 text-lg";

export function Inside() {
  return (
    <>
      <Part tone="tone-lime" title="Two readers and a referee" text="Two different models read every new request at the same moment. Sarvam Prism votes separately. When the readers disagree about the job, two against one decides.">
        <ul className="grid gap-4 narrow:-mx-2 lg:grid-cols-3">{READERS.map(([name, role, says]) => { const wins = says === "Quotation"; return (
          <li key={name} className={`flex min-h-52 flex-col rounded-2xl p-7 narrow:p-4 lg:min-h-72 ${wins ? "bg-obsidian text-chalk" : "border-2 border-obsidian/30"}`}><p className={wins ? "text-volt" : "text-dim"}>{role}</p><p className="mt-1 text-2xl font-semibold tracking-tight">{name}</p>
            <p className="mt-auto flex items-center justify-between pt-8"><span className={`display text-4xl ${wins ? "" : "line-through decoration-[3px]"}`}>{says}</span><span className={`grid size-11 shrink-0 place-items-center rounded-full ${wins ? "bg-volt text-obsidian" : "border-2 border-obsidian/40"}`}>{wins ? <Check className="size-6" strokeWidth={3} /> : <X className="size-5" strokeWidth={3} />}</span></p></li>); })}</ul>
        <p className="mt-6 text-lg font-semibold">So this one is treated as a quotation, and you see the plan before anything is made.</p>
      </Part>

      <Part tone="tone-lift" title="A number has to be yours" text="Before a figure is used, ordinary code looks for it in what you said. It knows digits, simple number words, lakhs and the numerals of every script. Close is not good enough.">
        <ul className="border-b border-rule">{NUMBERS.map(([said, figure, ok]) => (
          <li key={said} className="grid grid-cols-2 items-center gap-x-6 gap-y-1 border-t border-rule py-5 sm:grid-cols-[1.4fr_1fr_1fr]"><span className="hy !leading-[1.3] max-sm:col-span-2">“{said}”</span><span className={`figure text-3xl sm:text-5xl ${ok ? "text-hi" : "text-dim line-through decoration-bad decoration-[3px]"}`}>{figure}</span>
            <span className="flex items-center gap-3 justify-self-end text-lg font-semibold">{ok ? <Check aria-hidden className="size-5 text-hi" strokeWidth={3} /> : <X aria-hidden className="size-5 text-bad" strokeWidth={3} />}{ok ? "Used" : "You are asked"}</span></li>
        ))}</ul>
      </Part>

      <Part tone="tone-chalk" title="Every detail says where it came from" text="Beside each job is a list of what SAKSHAM knows. Each line carries one of six labels, so you can tell your facts from its assumptions.">
        <dl className="narrow:-mx-2 grid gap-px overflow-hidden rounded-2xl border border-rule bg-[var(--rule)] sm:grid-cols-2 lg:grid-cols-3">{SOURCES.map(([label, what, value, why]) => (
          <div key={label} className="flex flex-col bg-tone p-6 narrow:p-4 lg:min-h-52"><dt className={`w-fit rounded-md px-2.5 py-0.5 font-semibold ${label === "Missing" ? "border-2 border-dashed border-obsidian" : "bg-volt"}`}>{label}</dt><dd className="mt-4 text-dim">{what}</dd><dd className="min-h-10 text-2xl font-semibold tracking-tight">{value || <span className="mt-1.5 block h-7 w-28 rounded border-2 border-dashed border-edge"><span className="sr-only">Empty</span></span>}</dd><dd className="mt-2 leading-snug text-dim">{why}</dd></div>
        ))}</dl>
      </Part>

      <Part tone="tone-stone" title="One total, reached by two roads" text="A language model never does the sums. Code adds the bill line by line, then works it out again another way. If the two do not meet, the job is not marked finished.">
        <div className="grid items-center gap-6 narrow:-mx-2 lg:grid-cols-[1fr_auto_1fr]">
          <div className="paper p-7 narrow:p-4 sm:p-8"><p className="text-xl font-semibold tracking-tight">Line by line</p><dl className="mt-4"><div className={receipt}><dt>20 × ₹4,500</dt><dd>₹90,000</dd></div><div className={receipt}><dt>GST, 18% of ₹90,000</dt><dd>₹16,200</dd></div><div className="flex items-baseline justify-between gap-6 pt-6"><dt className="text-lg font-semibold">Total</dt><dd className="figure text-5xl">₹1,06,200</dd></div></dl></div>
          <span className="mx-auto grid size-16 place-items-center rounded-full bg-obsidian text-volt"><Equal className="size-8" strokeWidth={3} aria-label="equals" /></span>
          <div className="paper p-7 narrow:p-4 sm:p-8"><p className="text-xl font-semibold tracking-tight">All at once</p><dl className="mt-4"><div className={receipt}><dt>Everything sold</dt><dd>₹90,000</dd></div><div className={receipt}><dt>With GST on top</dt><dd>× 1.18</dd></div><div className="flex items-baseline justify-between gap-6 pt-6"><dt className="text-lg font-semibold">Total</dt><dd className="figure text-5xl">₹1,06,200</dd></div></dl></div>
        </div>
      </Part>

      <Part tone="tone-coal" title="Eight tools, and nothing else" text="When it does a job, the model cannot run code, browse or invent an action. It can only fill in details for these eight tools, and each one is checked after it runs.">
        <ul className="grid gap-3 narrow:-mx-2 sm:grid-cols-2 lg:grid-cols-4">{TOOLS.map(([Icon, name, where]) => <li key={name} className="flex min-h-36 flex-col rounded-xl border border-volt/35 bg-card p-6 narrow:p-4 lg:min-h-44"><Icon aria-hidden className="size-8 text-volt" strokeWidth={1.7} /><span className="mt-auto pt-6 text-xl font-semibold tracking-tight">{name}</span><span className="mt-1 text-dim">{where}</span></li>)}</ul>
        <p className="mt-6 flex items-center gap-3 text-lg text-dim"><Ban aria-hidden className="size-5 shrink-0 text-bad" />There is no tool for sending a message, making a payment or opening your email.</p>
      </Part>

      <Part tone="tone-lime" title="A second pair of eyes" text="When a proposal or report is drafted, a different model reviews it for claims you never made. A figure nobody supplied does not stay in. It is marked for you.">
        <div className="grid gap-5 narrow:-mx-2 lg:grid-cols-2">
          <div className="flex flex-col rounded-2xl border-2 border-obsidian/30 p-7 narrow:p-4 lg:min-h-72 lg:p-9"><p className="font-semibold">First draft</p><p className="mt-5 text-2xl leading-[1.5] font-medium tracking-tight sm:text-3xl sm:leading-[1.5]">The website will be ready in 6 weeks for ₹25,000, with <span className="line-through decoration-[3px]">40%</span> paid in advance.</p><p className="mt-auto pt-6 text-dim">You gave the six weeks and the price. You never said 40%.</p></div>
          <div className="paper flex flex-col !rounded-2xl p-7 narrow:p-4 lg:min-h-72 lg:p-9"><p className="font-semibold">What you receive</p><p className="mt-5 text-2xl leading-[1.5] font-medium tracking-tight sm:text-3xl sm:leading-[1.5]">The website will be ready in 6 weeks for ₹25,000, with <span className="gap-mark px-2 leading-tight">to confirm</span> % paid in advance.</p><p className="mt-auto pt-6 text-[#55584c]">You fill in the gap, or take the sentence out.</p></div>
        </div>
      </Part>
    </>
  );
}
