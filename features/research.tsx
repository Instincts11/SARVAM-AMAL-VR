"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, ExternalLink, LoaderCircle, SearchCheck, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useToast } from "@/components/providers";
import { Guide, LoadError, PageHead, Skeleton } from "@/components/ui";
import { MicButton, SpeakButton } from "@/components/work";
import { api } from "@/lib/api";
import { startWith } from "@/lib/content";
import { plural } from "@/lib/format";
import { useMe, useT } from "@/lib/hooks";
import { langTag } from "@/lib/languages";
import type { Research } from "@/lib/types";

const EXAMPLES = ["What is the GST rate on office chairs?", "Is there a fee for Udyam registration?", "When is the next last date for GSTR-3B?"];

function Answer({ job, open }: { job: Research; open: boolean }) {
  const t = useT();
  const toast = useToast();
  const cache = useQueryClient();
  const { data = job } = useQuery({
    queryKey: ["studio", job.id], queryFn: () => api.get<Research>(`/studio/${job.id}`), initialData: job,
    enabled: job.status === "running", refetchInterval: (q) => (q.state.data?.status === "running" ? 2500 : false),
  });
  const remove = async () => {
    try {
      await api.delete(`/studio/${job.id}`);
      void cache.invalidateQueries({ queryKey: ["research"] });
    } catch (e) { toast((e as Error).message, true); }
  };
  const points = data.result.points ?? [];
  const lang = langTag(data.request.language);
  const spoken = points.map((p) => p.said ?? p.claim).join(" ");
  const report = `Write a short report from this information about “${data.request.question}”:\n${points.map((p) => `- ${p.claim} (${new URL(p.url).hostname})`).join("\n")}`;
  return (
    <details open={open} className="panel group p-6 sm:p-8">
      <summary className="flex cursor-pointer list-none items-start gap-3">
        {data.status === "running" ? <LoaderCircle aria-hidden className="mt-1 size-5 shrink-0 animate-spin text-volt" /> : <SearchCheck aria-hidden className={`mt-1 size-5 shrink-0 ${data.status === "ready" ? "text-volt" : "text-bad"}`} />}
        <h2 className="flex-1 text-xl font-semibold tracking-tight">{data.request.question}</h2>
      </summary>
      <div className="mt-5 sm:pl-8" aria-live="polite">
        {data.status === "running" && <p className="text-muted">{t("Searching the web and reading the pages. This takes about twenty seconds.")}</p>}
        {data.status === "failed" && <p className="text-bad">{data.error}</p>}
        {data.status === "ready" && points.length === 0 && <p className="text-muted">{t("I read some pages, but none of them proved an answer, so I will not guess. Try asking it another way.")}</p>}
        <ul>{points.map((p) => (
          <li key={p.url + p.claim} className="border-t border-line py-5 first:border-0 first:pt-0">
            <p lang={p.said ? lang : "en"} className="text-lg font-medium">{p.said ?? p.claim}</p>
            {p.said && <p lang="en" className="mt-1 text-muted">{p.claim}</p>}
            <blockquote lang="en" cite={p.url} className="mt-3 border-l-2 border-volt pl-4 text-muted">“{p.quote}”</blockquote>
            <a href={p.url} target="_blank" rel="noopener noreferrer nofollow" className="mt-2 inline-flex min-h-11 max-w-full items-center gap-2 text-volt underline underline-offset-4"><span className="truncate">{new URL(p.url).hostname}</span><ExternalLink aria-hidden className="size-4 shrink-0" /></a>
          </li>
        ))}</ul>
        {data.status === "ready" && <p className="text-sm text-muted">{plural(data.result.pages ?? 0, "page")} read. {data.result.dropped ? `${data.result.dropped} ${data.result.dropped === 1 ? "point was" : "points were"} thrown away because the page did not say so.` : "Every point was found on its page."}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {points.length > 0 && <><Link href={startWith(report)} className="btn btn-quiet">{t("Make a report from this")}<ArrowRight aria-hidden className="size-4" /></Link><SpeakButton text={spoken} language={data.request.language} /></>}
          {data.status !== "running" && <button className="icon-btn ml-auto" onClick={() => void remove()} aria-label={`Delete: ${data.request.question}`}><Trash2 className="size-5" /></button>}
        </div>
      </div>
    </details>
  );
}

export function ResearchPage() {
  const t = useT();
  const { data: me } = useMe();
  const cache = useQueryClient();
  const [text, setText] = useState("");
  const { data, error, refetch } = useQuery({ queryKey: ["research"], queryFn: () => api.get<Research[]>("/studio?kind=research") });
  const ask = useMutation({
    mutationFn: (question: string) => api.post<Research>("/studio/research", { question, language: me?.response_language ?? "en-IN" }),
    onSuccess: (job) => { setText(""); cache.setQueryData<Research[]>(["research"], (old = []) => [job, ...old]); },
  });
  const ready = text.trim().length >= 8 && !ask.isPending;
  return (
    <div className="page">
      <PageHead title={t("Research")}>{t("Ask about a rule, a rate or a date. Every answer shows the words that prove it and the page they are on.")}</PageHead>
      <form className="rounded-2xl border border-edge bg-card p-3 transition-colors focus-within:border-volt" onSubmit={(e) => { e.preventDefault(); if (ready) ask.mutate(text.trim()); }}>
        <textarea rows={2} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} aria-label={t("Your question")} placeholder={t("Your question")} className="w-full resize-none bg-transparent px-2 py-1.5 text-lg placeholder:text-muted focus:!outline-none"
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (ready) ask.mutate(text.trim()); } }} />
        <div className="flex items-center justify-end gap-2">
          <MicButton language="unknown" mode="instruction" onText={(said) => setText((x) => (x ? `${x} ${said}` : said))} />
          <button className="btn btn-main" disabled={!ready}>{ask.isPending && <LoaderCircle className="size-5 animate-spin" />}{t("Look it up")}</button>
        </div>
      </form>
      {ask.error && <p role="alert" className="mt-3 text-bad">{ask.error.message}</p>}
      <div className="mt-4 mb-10 flex flex-wrap gap-2">{EXAMPLES.map((x) => <button key={x} type="button" className="chip" onClick={() => setText(x)}>{x}</button>)}</div>
      {error ? <LoadError error={error} retry={() => void refetch()} /> : !data ? <Skeleton rows={2} /> : <div className="space-y-4">{data.map((job, i) => <Answer key={job.id} job={job} open={i === 0} />)}</div>}
      <Guide page="research" />
    </div>
  );
}
