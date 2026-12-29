"use client";

import { ArrowRight, Check } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/api";

/** A question for the maker, answered by email. The backend keeps it; nothing is sent from here. */
export function QueryForm() {
  const [f, setF] = useState({ email: "", message: "" });
  const [state, setState] = useState<{ step: "write" | "sending" | "sent"; error?: string }>({ step: "write" });
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setState({ step: "sending" });
    try {
      await api.post("/public/queries", f);
      setState({ step: "sent" });
    } catch (x) {
      setState({ step: "write", error: (x as Error).message });
    }
  };
  const field = "w-full rounded-lg border border-edge bg-card px-3 text-chalk transition-colors placeholder:text-muted focus:border-volt";
  return (
    <section aria-labelledby="query-title">
      <h2 id="query-title" className="font-semibold">Have a question?</h2>
      {state.step === "sent" ? (
        <div role="status" className="mt-3">
          <p className="flex gap-2 text-soft"><Check aria-hidden className="mt-1 size-5 shrink-0 text-volt" /><span className="min-w-0 break-words">Your question is in. The answer will come to {f.email}.</span></p>
          <button type="button" className="mt-2 min-h-11 font-semibold text-volt" onClick={() => { setF({ ...f, message: "" }); setState({ step: "write" }); }}>Ask another</button>
        </div>
      ) : (
        <form onSubmit={send} className="mt-3 space-y-2 lg:mt-2.5">
          <input type="email" required maxLength={320} autoComplete="email" aria-label="Your email" placeholder="Your email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className={`${field} h-11 lg:h-10`} />
          <textarea required minLength={3} maxLength={1000} rows={2} aria-label="Your question" placeholder="Your question" value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} className={`${field} block h-20 resize-none py-2 lg:h-[3.75rem]`} />
          <div className="flex items-center justify-between gap-3">
            <p role={state.error ? "alert" : undefined} className={`text-sm leading-snug ${state.error ? "text-warn" : "text-muted"}`}>{state.error ?? "Used only to answer you."}</p>
            <button disabled={state.step === "sending"} className="btn btn-main shrink-0 lg:min-h-10 lg:py-1">{state.step === "sending" ? "Sending" : "Send"}<ArrowRight aria-hidden className="size-4" /></button>
          </div>
        </form>
      )}
    </section>
  );
}
