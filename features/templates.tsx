"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Empty, LoadError, PageHead, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { useMe, useT } from "@/lib/hooks";
import type { Template } from "@/lib/types";

const USES: Record<string, string[]> = {
  Students: ["study_plan", "document", "action_plan", "reminder"], Freelancers: ["proposal", "invoice", "meeting_summary", "message_draft"],
  Shopkeepers: ["quotation", "invoice", "message_draft", "action_plan"], Teachers: ["lesson_plan", "document", "message_draft"],
  Farmers: ["action_plan", "quotation", "reminder"], "Office employees": ["meeting_summary", "message_draft", "document", "action_plan"],
  Entrepreneurs: ["proposal", "quotation", "meeting_summary", "action_plan"],
};

export function Templates() {
  const t = useT();
  const router = useRouter();
  const { data: me } = useMe();
  const [q, setQ] = useState("");
  const [who, setWho] = useState("");
  const { data, error, refetch } = useQuery({ queryKey: ["templates"], queryFn: () => api.get<Template[]>("/templates"), staleTime: Infinity });
  const start = useMutation({ mutationFn: (key: string) => api.post<{ conversation_id: string }>("/instructions", { template: key, language: me?.response_language }), onSuccess: (r) => router.push(`/workspace?c=${r.conversation_id}`) });
  const [pick, setPick] = useState("");
  const detail = (x: Template) => (
    <>
      <p className="text-xl">{x.purpose}.</p>
      <p className="mt-6 font-semibold">I will ask for</p>
      <ul className="mt-2 space-y-1.5">{x.required.map((r) => <li key={r} className="flex items-center gap-3"><span aria-hidden className="h-4 w-8 rounded border-2 border-dashed border-edge" />{r}</li>)}</ul>
      {x.optional.length > 0 && <p className="mt-4 text-muted">You can also set: {x.optional.join(", ").toLowerCase()}.</p>}
      <button className="btn btn-main mt-8 w-full" aria-label={`Start ${x.name}`} disabled={start.isPending} onClick={() => start.mutate(x.key)}>Start</button>
    </>
  );
  const shown = (data ?? []).filter((x) => (!who || USES[who].includes(x.key)) && `${x.name} ${x.purpose}`.toLowerCase().includes(q.toLowerCase()));
  const chosen = shown.find((x) => x.key === pick) ?? shown[0];
  return (
    <div className="px-4 py-8 sm:px-8 lg:py-12">
      <PageHead title="Start from a template">Pick a job and answer a few questions. You can still change anything before it runs.</PageHead>
      <div className="mb-8 flex flex-wrap gap-3">
        <input type="search" className="input w-auto min-w-52 flex-1 sm:max-w-sm" placeholder={t("Search")} aria-label="Search templates" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input w-auto" aria-label="Useful for" value={who} onChange={(e) => setWho(e.target.value)}><option value="">Everyone</option>{Object.keys(USES).map((k) => <option key={k}>{k}</option>)}</select>
      </div>
      {error ? <LoadError error={error} retry={() => void refetch()} /> : !data ? <Skeleton rows={6} /> : !chosen ? <Empty title="No template matches">Try another word, or describe the job in the workspace.</Empty> : (
        <div className="grid gap-x-14 lg:grid-cols-[1.3fr_1fr]">
          <ul>{shown.map((x) => {
            const on = x.key === chosen.key;
            return (
              <li key={x.key} className="border-t border-line last:border-b">
                <button aria-expanded={on} onClick={() => setPick(x.key)} onFocus={() => setPick(x.key)} onMouseEnter={() => setPick(x.key)} className={`w-full py-4 text-left text-2xl font-bold transition-[color,padding] sm:text-4xl ${on ? "pl-4 text-volt" : "text-muted hover:text-chalk"}`}>{t(x.name)}</button>
                {on && <div className="pb-6 pl-4 lg:hidden">{detail(x)}</div>}
              </li>
            );
          })}</ul>
          <div className="hidden lg:block"><div key={chosen.key} className="panel rise sticky top-24 p-8">{detail(chosen)}</div></div>
        </div>
      )}
    </div>
  );
}
