import { BellRing, Check } from "lucide-react";
import { Fragment } from "react";

type Text = { kind: "text"; title: string; blocks: [string, string[]][] };
type Bill = { kind: "bill"; title: string; to: string; lines: [string, string][]; total: string };
type Art = Text | Bill | { kind: "days" } | { kind: "season" } | { kind: "message"; to: string; body: string[] } | { kind: "bell"; title: string; when: string };

/** Sample results, one for each job. Figures are examples and add up. */
const ART: Record<string, Art> = {
  quotation: { kind: "bill", title: "Quotation", to: "Ravi Traders", lines: [["Office chair, 20 × ₹4,500", "₹90,000"], ["GST 18%", "₹16,200"]], total: "₹1,06,200" },
  invoice: { kind: "bill", title: "Invoice 014", to: "Meera Bakery", lines: [["Website design", "₹25,000"], ["Photography, 2 × ₹3,000", "₹6,000"], ["GST 18%", "₹5,580"]], total: "₹36,580" },
  study_plan: { kind: "days" },
  proposal: { kind: "text", title: "Website for Meera Bakery", blocks: [["What you need", ["Customers ask for the menu on the phone. You want them to see it, and order, online."]], ["What we will deliver", ["A five-page website", "An online order form", "One hour of training"]], ["Price", ["₹25,000, as agreed"]]] },
  meeting_summary: { kind: "text", title: "Annual day meeting", blocks: [["Decided", ["The event is on 15 January."]], ["To do", ["Priya sends the budget by Friday", "Arun books the hall"]], ["Still open", ["Who will welcome the guests?"]]] },
  lesson_plan: { kind: "text", title: "Photosynthesis, Class 7", blocks: [["By the end", ["Explain how a leaf makes food"]], ["In class, 40 minutes", ["Recall: what does a plant need?", "Draw and label a leaf", "Test a leaf for starch"]], ["Check", ["Why are most leaves green?"]]] },
  message_draft: { kind: "message", to: "To a customer, friendly", body: ["Hello Anita,", "I hope the chairs are working well. The balance is still open on our side. Could you let me know when to expect it?", "Thank you!"] },
  action_plan: { kind: "season" },
  document: { kind: "text", title: "Shop renovation, week two", blocks: [["Where we are", ["The floor is finished. Painting began on Monday."]], ["What is delayed", ["Shelves arrive four days late."]], ["Next", ["Fit the lights", "Move the stock back"]]] },
  reminder: { kind: "bell", title: "Call the supplier", when: "Tomorrow, 10:00" },
};
const DAYS = [[2, 1], [1, 2], [2, 1], [1, 1], [2, 1], [1, 2], [0, 0], [2, 1], [1, 2], [2, 1], [1, 1], [2, 1], [1, 2], [0, 0], [1, 1], [2, 1], [1, 2], [2, 1], [1, 1], [2, 1], [0, 0]];
const SEASON: [string, string, number, number][] = [["Prepare the field", "1 to 10 June", 0, 14], ["Sow", "11 to 16 June", 14, 9], ["First weeding", "2 to 8 July", 45, 10], ["Irrigate", "9 to 20 July", 55, 17], ["Harvest", "1 August onwards", 82, 18]];

/** What a finished job leaves behind. Decorative: the words beside it carry the meaning. */
export function Artefact({ job, className = "" }: { job: string; className?: string }) {
  const a = ART[job];
  if (a.kind === "bell")
    return <div aria-hidden className={`flex items-center gap-5 rounded-2xl bg-chalk p-6 narrow:p-4 text-obsidian ${className}`}><span className="grid size-14 shrink-0 place-items-center rounded-full bg-volt"><BellRing /></span><span><b className="block text-2xl tracking-tight">{a.title}</b><span className="text-lg text-[#55584c]">{a.when}</span></span></div>;
  if (a.kind === "message")
    return <div aria-hidden className={className}><div className="space-y-3 rounded-2xl rounded-br-none bg-chalk p-6 narrow:p-4 text-lg text-obsidian sm:p-8">{a.body.map((x) => <p key={x}>{x}</p>)}</div><p className="mt-3 text-right text-dim">{a.to}. You press send.</p></div>;
  return (
    <div aria-hidden className={`paper p-6 narrow:p-4 sm:p-9 ${className}`}>
      {a.kind === "bill" && <>
        <p className="text-3xl font-bold tracking-tight">{a.title}</p><p className="mt-1">For {a.to}</p>
        <dl className="mt-8 border-t-2 border-obsidian">{a.lines.map(([k, v]) => <div key={k} className="flex justify-between gap-6 border-b border-obsidian/15 py-3"><dt>{k}</dt><dd>{v}</dd></div>)}<div className="flex items-baseline justify-between gap-6 pt-4 font-bold"><dt className="text-xl">Total</dt><dd className="figure text-4xl">{a.total}</dd></div></dl>
      </>}
      {a.kind === "text" && <><p className="text-3xl font-bold tracking-tight">{a.title}</p>{a.blocks.map(([h, xs]) => <Fragment key={h}><p className="mt-6 border-t border-obsidian/20 pt-3 font-bold text-moss">{h}</p>{xs.map((x) => <p key={x} className="mt-1 text-lg leading-snug">{x}</p>)}</Fragment>)}</>}
      {a.kind === "days" && <>
        <p className="text-3xl font-bold tracking-tight">Three weeks to the exam</p>
        <div className="mt-7 grid grid-cols-7 gap-1.5 sm:gap-2">{DAYS.map(([p, m], i) => <span key={i} className="flex h-20 flex-col justify-end gap-1 rounded bg-obsidian/[0.06] p-1 sm:h-24">{p > 0 && <><span className="rounded-sm bg-obsidian" style={{ height: p * 20 }} /><span className="rounded-sm bg-volt-deep" style={{ height: m * 13 }} /></>}</span>)}</div>
        <p className="mt-5 flex gap-6"><span className="flex items-center gap-2"><i className="size-3 rounded-sm bg-obsidian" />Physics</span><span className="flex items-center gap-2"><i className="size-3 rounded-sm bg-volt-deep" />Maths</span></p>
      </>}
      {a.kind === "season" && <>
        <p className="text-3xl font-bold tracking-tight">This season</p>
        <ul className="mt-6">{SEASON.map(([n, d, x, w], i) => <li key={n} className="border-t border-obsidian/15 py-3"><span className="flex items-center justify-between gap-4"><span className="flex items-center gap-2 text-lg font-semibold">{i === 0 && <Check className="size-5 text-moss" />}{n}</span><span className="text-sm">{d}</span></span><span className="mt-2 block h-2 rounded-full bg-obsidian/10"><span className={`block h-2 rounded-full ${i ? "bg-obsidian" : "bg-volt-deep"}`} style={{ marginLeft: `${x}%`, width: `${w}%` }} /></span></li>)}</ul>
      </>}
    </div>
  );
}
