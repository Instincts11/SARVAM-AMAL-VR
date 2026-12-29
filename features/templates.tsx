"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowRight, Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Empty, Guide, LoadError, PageHead, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { jobOf } from "@/lib/content";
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
      <h2 className="text-2xl font-semibold tracking-tight">{t(x.name)}</h2>
      <p className="mt-3 text-soft">{t(jobOf(x.key)?.about ?? x.purpose)}</p>
      <h3 className="h3 mt-8">{t("I will ask for")}</h3>
      <ul className="mt-2 space-y-1.5">{x.required.map((r) => <li key={r} className="flex items-center gap-3"><span aria-hidden className="h-4 w-8 rounded border-2 border-dashed border-edge" />{t(r)}</li>)}</ul>
      {x.optional.length > 0 && <p className="mt-4 text-sm text-muted">{t("You can also set")}: {x.optional.map(t).join(", ").toLowerCase()}.</p>}
      <div className="mt-8 grid gap-x-8 gap-y-6 border-t border-line pt-6 sm:grid-cols-2">{([["You get", jobOf(x.key)?.get], ["I will check", jobOf(x.key)?.checks]] as const).map(([head, list]) => <div key={head}><h3 className="h3">{t(head)}</h3><ul className="mt-2 space-y-2 text-muted">{list?.map((g) => <li key={g} className="flex gap-2.5"><Check aria-hidden className="mt-1 size-4 shrink-0 text-volt" />{t(g)}</li>)}</ul></div>)}</div>
      <button className="btn btn-main mt-8 w-full" aria-label={`Start ${x.name}`} disabled={start.isPending} onClick={() => start.mutate(x.key)}>{t("Start")}</button>
    </>
  );
  const shown = (data ?? []).filter((x) => (!who || USES[who].includes(x.key)) && `${x.name} ${x.purpose}`.toLowerCase().includes(q.toLowerCase()));
  const chosen = shown.find((x) => x.key === pick) ?? shown[0];
  return (
    <div className="page">
      <PageHead title={t("Start from a template")}>{t("Pick a job and answer a few questions. You can still change anything before it runs.")}</PageHead>
      <div className="mb-8 flex flex-wrap gap-3">
        <input type="search" className="input w-auto min-w-52 flex-1 sm:max-w-sm" placeholder={t("Search")} aria-label="Search templates" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input w-auto" aria-label="Useful for" value={who} onChange={(e) => setWho(e.target.value)}><option value="">Everyone</option>{Object.keys(USES).map((k) => <option key={k}>{k}</option>)}</select>
      </div>
      {error ? <LoadError error={error} retry={() => void refetch()} /> : !data ? <Skeleton rows={6} /> : !chosen ? <Empty title="No template matches">Try another word, or describe the job in the workspace.</Empty> : (
        <div className="grid gap-x-14 lg:grid-cols-[1fr_1.35fr]">
          <ul>{shown.map((x) => {
            const on = x.key === chosen.key;
            return (
              <li key={x.key} className="border-t border-line last:border-b">
                <button aria-expanded={on} onClick={() => setPick(x.key)} onFocus={() => setPick(x.key)} onMouseEnter={() => setPick(x.key)} className={`w-full flex items-center justify-between gap-4 py-4 text-left text-xl font-semibold tracking-tight transition-colors ${on ? "text-volt" : "text-soft hover:text-chalk"}`}>{t(x.name)}<ArrowRight aria-hidden className={`size-5 shrink-0 transition ${on ? "" : "-translate-x-1 opacity-0"}`} /></button>
                {on && <div className="pb-8 lg:hidden">{detail(x)}</div>}
              </li>
            );
          })}</ul>
          <div className="hidden lg:block"><div key={chosen.key} className="panel rise sticky top-24 p-8 xl:p-10">{detail(chosen)}</div></div>
        </div>
      )}
      <Guide page="templates" />
    </div>
  );
}
