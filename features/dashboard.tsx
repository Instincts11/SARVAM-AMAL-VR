"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowRight, Bell } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Saathi } from "@/components/brand";
import { Guide, LoadError, Skeleton, StatusText } from "@/components/ui";
import { Files, MicButton, useRefresh } from "@/components/work";
import { api } from "@/lib/api";
import { JOBS } from "@/lib/content";
import { clock, day, plural } from "@/lib/format";
import { useMe, useT } from "@/lib/hooks";
import type { Brief, FileInfo, Task } from "@/lib/types";

type Overview = {
  counts: { completed: number; active: number; overdue: number; awaiting: number };
  today: Task[]; upcoming: Task[]; reminders: { id: string; title: string; due_at: string; status: string }[];
  running: Brief[]; files: FileInfo[]; noticed: { kind: string; count: number; title?: string; link: string }[];
};

const FOR_YOU: Record<string, [string, string][]> = {
  Student: [["study_plan", "Study plan"], ["meeting_summary", "Meeting summary"]],
  Freelancer: [["proposal", "Client proposal"], ["invoice", "Invoice"]],
  Shopkeeper: [["quotation", "Quotation"], ["invoice", "Invoice"]],
  Teacher: [["lesson_plan", "Lesson plan"], ["message_draft", "Message or email"]],
  Farmer: [["action_plan", "Work plan and checklist"], ["reminder", "Reminder"]],
};
const notice = (n: Overview["noticed"][number]) =>
  n.kind === "overdue" ? `${plural(n.count, "task is", "tasks are")} overdue.`
    : n.kind === "awaiting" ? `${plural(n.count, "job is", "jobs are")} waiting for you.`
      : n.count === 1 ? `“${n.title}” is due tomorrow.` : `${n.count} tasks are due tomorrow, starting with “${n.title}”.`;

export function TaskRow({ task }: { task: Task }) {
  const refresh = useRefresh();
  const toggle = useMutation({ mutationFn: () => api.patch(`/tasks/${task.id}`, { status: task.status === "done" ? "todo" : "done" }), onSettled: refresh });
  return (
    <li className="flex items-center gap-3 border-b border-line py-1 last:border-0">
      <label className="flex size-11 shrink-0 items-center justify-center"><input type="checkbox" className="size-5" aria-label={`Finish ${task.title}`} checked={task.status === "done"} disabled={toggle.isPending} onChange={() => toggle.mutate()} /></label>
      <span className="min-w-0 flex-1 break-words">{task.title}{task.description && <span className="block text-sm text-muted">{task.description}</span>}</span>
      {task.due_at && <span className="shrink-0 text-sm text-muted">{day(task.due_at)}</span>}
    </li>
  );
}

export function Dashboard() {
  const t = useT();
  const router = useRouter();
  const { data: me } = useMe();
  const [text, setText] = useState("");
  const { data, error, refetch } = useQuery({ queryKey: ["overview"], queryFn: () => api.get<Overview>("/overview"), refetchInterval: 15_000 });
  const start = useMutation({
    mutationFn: (key: string) => api.post<{ conversation_id: string }>("/instructions", { template: key, language: me?.response_language }),
    onSuccess: (r) => router.push(`/workspace?c=${r.conversation_id}`),
  });
  if (!me) return null;
  const go = () => text.trim() && router.push(`/workspace?q=${encodeURIComponent(text.trim())}`);
  const quick = [...(FOR_YOU[me.profession] ?? [["quotation", "Quotation"], ["study_plan", "Study plan"]]), ["action_plan", "Plan my day"], ["document", "Create a document"]];
  const mine = (FOR_YOU[me.profession] ?? []).map(([k]) => k);
  const suggested = [...JOBS].sort((a, b) => Number(mine.includes(b.key)) - Number(mine.includes(a.key))).slice(0, 6);
  const metric = (label: string, n: number, tone = "") => (
    <div key={label} className="flex items-center justify-between gap-4 border-b border-line py-4"><dt className="text-muted">{t(label)}</dt><dd className={`figure text-4xl ${tone}`}>{n}</dd></div>
  );
  return (
    <div>
      <section className="border-b border-line bg-coal"><div className="page !pb-8 lg:!pt-16">
        <h1 className="hx max-w-4xl">{t("What would you like to get done today?")}</h1>
        <form className="mt-10 flex items-center gap-2 rounded-2xl border border-edge bg-obsidian py-2 pr-2 pl-5 transition-colors focus-within:border-volt" onSubmit={(e) => { e.preventDefault(); go(); }}>
          <input className="min-h-14 min-w-0 flex-1 bg-transparent text-lg placeholder:text-muted focus:outline-none sm:text-xl" value={text} onChange={(e) => setText(e.target.value)} placeholder={t("Tell me what you need, in any language")} aria-label={t("Tell me what you need, in any language")} />
          <MicButton big language="unknown" mode="instruction" onText={(said) => setText((x) => (x ? `${x} ${said}` : said))} />
          <button className="icon-btn !size-14 !text-volt" disabled={!text.trim()} aria-label={t("Continue")}><ArrowRight className="size-7" /></button>
        </form>
        <div className="mt-5 flex flex-wrap gap-2">
          {quick.map(([k, label]) => <button key={label} className="btn btn-quiet" disabled={start.isPending} onClick={() => start.mutate(k)}>{t(label)}</button>)}
          <Link href="/automations" className="btn btn-quiet">{t("Automations")}</Link>
        </div>
      </div></section>

      <div className="page">
        {error ? <LoadError error={error} retry={() => void refetch()} /> : !data ? <Skeleton rows={4} /> : (
          <div className="grid gap-12 lg:grid-cols-[1.7fr_1fr] xl:gap-16">
            <div className="min-w-0 space-y-12">
              <section id="in-progress">
                <h2 className="h2 mb-4">{t("In progress")}</h2>
                {data.running.length === 0 ? <div className="panel flex items-center gap-6 p-6"><Saathi className="size-16 shrink-0" /><p className="text-muted"><span className="block text-lg font-semibold text-chalk">{t("Nothing is running")}</span>{t("Give me a task and you can follow each step here.")}</p></div> : (
                  <ul className="space-y-3">{data.running.map((e) => (
                    <li key={e.id}><Link href={e.conversation_id ? `/workspace?c=${e.conversation_id}` : `/tasks/${e.id}/execution`} className="panel block overflow-hidden transition-colors hover:border-edge hover:bg-lift">
                      <span className="flex flex-wrap items-center gap-x-4 gap-y-1 p-5"><span className="min-w-40 flex-1 text-lg font-semibold">{e.title || "Reading your request"}{e.current_step && <span className="block text-base font-normal text-muted">{e.current_step}</span>}</span><StatusText status={e.status} /></span>
                      {e.steps_total > 0 && <span role="progressbar" aria-valuenow={e.steps_done} aria-valuemax={e.steps_total} aria-label="Steps finished" className="flex gap-1 px-5 pb-5">{Array.from({ length: e.steps_total }, (_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i < e.steps_done ? "bg-volt" : "bg-line"}`} />)}</span>}
                    </Link></li>
                  ))}</ul>
                )}
              </section>
              <section>
                <h2 className="h2 mb-2">{t("Due today")}</h2>
                {data.today.length + data.reminders.length === 0 ? <p className="border-y border-line py-5 text-muted">{t("Nothing is due today. Ask for a study plan or a work plan, and each day’s work will appear here.")}</p> : (
                  <ul>
                    {data.reminders.map((r) => <li key={r.id} className="flex items-center gap-3 border-b border-line py-3"><Bell className="mx-3 size-5 text-volt" /><span className="flex-1">{r.title}</span><span className="text-sm text-muted">{clock(r.due_at)}</span></li>)}
                    {data.today.map((x) => <TaskRow key={x.id} task={x} />)}
                  </ul>
                )}
                {data.upcoming.length > 0 && <><h2 className="h2 mt-10 mb-2">{t("Coming up")}</h2><ul>{data.upcoming.map((x) => <TaskRow key={x.id} task={x} />)}</ul></>}
              </section>
            </div>
            <div className="min-w-0 space-y-12">
              <dl className="panel px-6 py-2 [&>div:last-child]:border-0">
                {data.counts.awaiting > 0 && <div className="on-volt -mx-3 mt-1 mb-2 rounded-lg bg-volt p-5 text-obsidian"><dd className="figure text-7xl">{data.counts.awaiting}</dd><dt className="mt-2 text-lg font-semibold">{t("Waiting for you")}</dt></div>}
                {metric("Open", data.counts.active)}{metric("Overdue", data.counts.overdue, data.counts.overdue ? "text-bad" : "")}{metric("Completed", data.counts.completed, "text-volt")}
              </dl>
              {data.noticed.length > 0 && <section><h2 className="h2 mb-3">{t("SAKSHAM noticed")}</h2><ul className="space-y-3">{data.noticed.map((n) => <li key={n.kind}><Link className="block border-l-2 border-volt py-1 pl-4 hover:text-volt" href={n.link}>{notice(n)}</Link></li>)}</ul></section>}
              <section><h2 className="h2 mb-3">{t("Recent files")}</h2>{data.files.length ? <Files files={data.files} /> : <p className="text-muted">{t("Quotations, plans and reports you make will be kept here.")}</p>}</section>
            </div>
          </div>
        )}
        <section className="mt-20 border-t border-line pt-10">
          <div className="mb-8 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2"><h2 className="text-2xl font-semibold tracking-tight">{t("Things you can hand over now")}</h2><Link href="/templates" className="link">{t("See all ten")}</Link></div>
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{suggested.map((j) => (
            <li key={j.key}><button className="panel flex h-full w-full flex-col p-6 text-left transition-colors hover:border-edge hover:bg-lift" disabled={start.isPending} onClick={() => start.mutate(j.key)}><span className="text-xl font-semibold tracking-tight">{t(j.name)}</span><span className="mt-2 mb-5 text-muted">{t(j.about)}</span><span className="mt-auto font-semibold text-volt">{t("Start")}</span></button></li>
          ))}</ul>
        </section>
        <Guide page="dashboard" />
      </div>
    </div>
  );
}
