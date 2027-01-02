"use client";

import { Check, X } from "lucide-react";
import { Fragment, useState } from "react";

const START = "Make a quotation for twenty office chairs";
/** What an eager model might claim, and the words that would prove it. */
const CLAIMS = [
  { label: "Item", value: "Office chairs", proof: /office chairs?/i, ask: "What do they want to buy?" },
  { label: "Quantity", value: "20", proof: /\b(?:20|twenty)\b|२०|൨൦|௨௦|౨౦|೨೦|২০|૨૦|੨੦|୨୦/i, ask: "How many?" },
  { label: "Price each", value: "₹3,999", proof: /(?<![\d,.])3,?999(?![\d]|,\d|\.\d)/, ask: "What is the price of one?" },
  { label: "Customer", value: "Acme Ltd", proof: /\bacme ltd\b/i, ask: "Who is it for?" },
];
const ADD = [["Add the price", " at ₹3,999 each", 2], ["Add the customer", " for Acme Ltd", 3]] as const;

/** The evidence rule, small enough to play with. No request is made: this is plain text matching. */
export function ProofLab() {
  const [text, setText] = useState(START);
  const hits = CLAIMS.map((c) => c.proof.exec(text));
  const marks = hits.filter((h) => h !== null).sort((a, b) => a.index - b.index);
  const parts: React.ReactNode[] = [];
  let at = 0;
  for (const m of marks) {
    if (m.index < at) continue;
    parts.push(<Fragment key={at}>{text.slice(at, m.index)}</Fragment>, <span key={`p${m.index}`} className="proof">{m[0]}</span>);
    at = m.index + m[0].length;
  }
  parts.push(<Fragment key="end">{text.slice(at)}{" "}</Fragment>);
  const type = "hy col-start-1 row-start-1 !leading-[1.45] whitespace-pre-wrap break-words [text-wrap:wrap]";
  return (
    <div>
      <label htmlFor="proof-text" className="text-lg text-dim">Change this sentence and watch the facts below</label>
      <div className="mt-4 grid border-b-2 border-edge pb-6 lg:pb-3 focus-within:border-volt">
        <div aria-hidden className={type}>{parts}</div>
        <textarea id="proof-text" rows={1} value={text} maxLength={160} spellCheck={false} onChange={(e) => setText(e.target.value.replace(/\n/g, " "))} className={`${type} resize-none overflow-hidden bg-transparent text-transparent caret-volt outline-none selection:bg-volt/40`} />
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        {ADD.map(([label, words, i]) => <button key={label} disabled={!!hits[i]} onClick={() => setText((t) => t.trimEnd() + words)} className="btn btn-quiet">{label}</button>)}
        <button onClick={() => setText(START)} className="btn text-muted hover:text-chalk">Start again</button>
      </div>
      <ul className="narrow:-mx-2 mt-14 grid gap-px lg:mt-7 overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4" aria-live="polite">
        {CLAIMS.map((c, i) => { const ok = !!hits[i]; return (
          <li key={c.label} className={`flex min-h-64 flex-col p-7 narrow:p-4 lg:min-h-48 lg:p-6 transition-colors duration-300 ${ok ? "bg-volt text-obsidian" : "bg-coal"}`}>
            <span className={ok ? "text-[#3a4500]" : "text-muted"}>{c.label}</span>
            <span className={`mt-1 text-3xl font-semibold tracking-tight transition-all ${ok ? "" : "text-muted line-through decoration-bad decoration-2"}`}>{c.value}</span>
            <span className="mt-auto flex items-start gap-2 pt-8 text-lg font-semibold">{ok ? <Check className="mt-1 size-5 shrink-0" strokeWidth={3} /> : <X className="mt-1 size-5 shrink-0 text-bad" strokeWidth={3} />}{ok ? <span>Kept. You said “{hits[i]![0]}”.</span> : <span>Dropped. You are asked: {c.ask}</span>}</span>
          </li>
        ); })}
      </ul>
    </div>
  );
}
