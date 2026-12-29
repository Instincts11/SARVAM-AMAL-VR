"use client";

import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/api";

/** One field for a question and the address to answer. The backend keeps it; nothing is sent from here. */
export function QueryField() {
  const [text, setText] = useState("");
  const [state, setState] = useState<{ busy?: boolean; note?: string; bad?: boolean }>({});
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || state.busy) return;
    setState({ busy: true });
    try {
      const { email } = await api.post<{ email: string }>("/public/queries", { message: text });
      setText("");
      setState({ note: `Sent. The answer will come to ${email}.` });
    } catch (x) {
      setState({ note: (x as Error).message, bad: true });
    }
  };
  return (
    <form onSubmit={send}>
      <div className="flex items-center rounded-lg border border-edge bg-card pr-1 transition-colors focus-within:border-volt">
        <input value={text} onChange={(e) => { setText(e.target.value); if (state.note) setState({}); }} maxLength={1000} aria-label="Your email and question" placeholder="Your email and question" className="min-h-12 min-w-0 flex-1 bg-transparent px-4 text-chalk placeholder:text-muted focus:!outline-none" />
        <button aria-label="Send your question" disabled={state.busy} className="grid size-11 shrink-0 place-items-center text-volt disabled:opacity-45"><ArrowRight aria-hidden className="size-5" /></button>
      </div>
      <p role="status" className={`mt-2 text-sm leading-snug break-words empty:hidden ${state.bad ? "text-warn" : "text-soft"}`}>{state.note}</p>
    </form>
  );
}
