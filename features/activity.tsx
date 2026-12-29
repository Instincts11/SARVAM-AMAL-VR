"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { Empty, LoadError, PageHead, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { when } from "@/lib/format";
import { type Day, DailyChart } from "@/components/daily-chart";
import type { Event } from "@/lib/types";

type Page = { summary: Record<string, number>; daily: Day[]; events: Event[] };
const TOOLS = ["calculate_totals", "build_schedule", "draft_content", "create_tasks", "create_reminders", "generate_pdf", "generate_docx", "generate_xlsx"];

export function Activity() {
  const [f, setF] = useState({ status: "", tool: "", days: "0" });
  const { data, error, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ["activity", f], initialPageParam: 0,
    queryFn: ({ pageParam }) => api.get<Page>(`/activity?${new URLSearchParams({ ...f, before: String(pageParam) })}`),
    getNextPageParam: (last) => (last.events.length === 50 ? last.events.at(-1)?.id : undefined),
  });
  const s = data?.pages[0].summary;
  const events = data?.pages.flatMap((p) => p.events) ?? [];
  return (
    <div className="px-4 py-8 sm:px-8 lg:py-12">
      <PageHead title="Everything that happened">A record of each request, approval, tool and check. Message text and file contents are not stored here.</PageHead>
      {s && data && (
        <section aria-label="Summary" className="mb-12 grid gap-10 lg:grid-cols-[1.5fr_1fr]">
          <DailyChart days={data.pages[0].daily} />
          <dl className="grid grid-cols-2 content-start gap-x-8">
            {([["Tasks created", s.tasks_created], ["Tasks completed", s.tasks_completed], ["Files made", s.files], ["Automation runs", s.automation_runs], ["Jobs that failed", s.failed]] as const).map(([k, n]) => <div key={k} className="border-t border-line py-4"><dd className={`figure text-5xl ${k === "Jobs that failed" && n ? "text-bad" : ""}`}>{n}</dd><dt className="mt-2 text-muted">{k}</dt></div>)}
          </dl>
        </section>
      )}
      <div className="mb-6 flex flex-wrap gap-3">
        <select className="input w-auto" aria-label="Time" value={f.days} onChange={(e) => setF({ ...f, days: e.target.value })}><option value="0">All time</option><option value="1">Last day</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option></select>
        <select className="input w-auto" aria-label="Result" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="">Any result</option><option value="ok">Worked</option><option value="error">Failed</option></select>
        <select className="input w-auto" aria-label="Tool" value={f.tool} onChange={(e) => setF({ ...f, tool: e.target.value })}><option value="">Any tool</option>{TOOLS.map((t) => <option key={t} value={t}>{t.replaceAll("_", " ")}</option>)}</select>
      </div>
      {error ? <LoadError error={error} retry={() => void refetch()} /> : !data ? <Skeleton rows={6} /> : events.length === 0 ? <Empty title="Nothing here yet" /> : (
        <ol className="divide-y divide-line border-y border-line">{events.map((e) => (
          <li key={e.id}><details className="py-3"><summary className="flex flex-wrap items-baseline gap-x-4"><span className={`min-w-52 flex-1 ${e.status === "error" ? "text-bad" : ""}`}>{e.summary}</span><span className="text-sm text-muted">{when(e.created_at)}</span></summary>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 text-sm text-muted"><dt>Action</dt><dd>{e.event_type.replaceAll("_", " ")}</dd>{e.tool_name && <><dt>Tool</dt><dd>{e.tool_name.replaceAll("_", " ")}</dd></>}<dt>Result</dt><dd>{e.status === "ok" ? "Worked" : "Failed"}</dd></dl>
            {e.execution_id && <Link className="text-sm text-volt underline" href={`/tasks/${e.execution_id}/execution`}>Open the full record</Link>}
          </details></li>
        ))}</ol>
      )}
      {hasNextPage && <button className="btn btn-quiet mt-6" disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>Show older</button>}
    </div>
  );
}
