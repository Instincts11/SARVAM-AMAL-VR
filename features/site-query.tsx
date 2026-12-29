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
      <input value={text} onChange={(e) => { setText(e.target.value); if (state.note) setState({}); }} maxLength={1000} aria-label="Your email and question" placeholder="Your email and question" className="min-h-12 w-full rounded-lg border border-edge bg-card px-4 text-chalk transition-colors placeholder:text-muted focus:border-volt" />
      <button disabled={state.busy} className="btn btn-main mt-3 min-h-12 w-full">{state.busy ? "Sending" : "Send your question"}<ArrowRight aria-hidden className="size-5" /></button>
      <p role="status" className={`mt-3 text-sm leading-snug break-words empty:hidden ${state.bad ? "text-warn" : "text-soft"}`}>{state.note}</p>
    </form>
  );
}
