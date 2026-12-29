"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Confirm, Dialog, Empty, Guide, LoadError, PageHead, Skeleton } from "@/components/ui";
import { useRefresh } from "@/components/work";
import { api, ApiError } from "@/lib/api";
import { RECIPES } from "@/lib/content";
import { when } from "@/lib/format";
import { useT } from "@/lib/hooks";

type Config = { trigger: { type: string; time: string; weekday: number; date: string | null; contains: string }; condition: { type: string; count: number }; action: { type: string; title: string } };
type Auto = Config & { id: string; name: string; enabled: boolean; next_run_at: string | null; runs: { id: string; status: string; summary: string; error: string | null; file_id: string | null; started_at: string; completed_at: string | null }[] };
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function describe({ trigger: t, condition: c, action: a }: Config): [string, string, string] {
  return [
    t.type === "daily" ? `Every day at ${t.time}` : t.type === "weekly" ? `Every ${DAYS[t.weekday]} at ${t.time}` : t.type === "once" ? `On ${t.date} at ${t.time}` : t.contains ? `When I finish a task containing “${t.contains}”` : "When I finish any task",
    c.type === "always" ? "" : c.type === "overdue_at_least" ? `and ${c.count} or more tasks are overdue` : `and ${c.count} or more tasks are open`,
    a.type === "create_task" ? `add the task “${a.title}”` : a.type === "reminder" ? `remind me: “${a.title}”` : "make a PDF report of my week",
  ];
}

/** The workflow as a circuit: live lines are lit, paused ones are not. */
function Flow({ config, on }: { config: Config; on: boolean }) {
  const [trigger, condition, action] = describe(config);
  const nodes = [["When", trigger], ...(condition ? [["If", condition.replace(/^and /, "")]] : []), ["Do", action]];
  return (
    <ol className="flex flex-col sm:flex-row sm:items-stretch">
      {nodes.map(([k, v], i) => (
        <li key={k} className="flex flex-1 flex-col sm:flex-row sm:items-center">
          {i > 0 && <span aria-hidden className={`ml-6 h-5 w-0.5 shrink-0 sm:ml-0 sm:h-0.5 sm:w-6 ${on ? "bg-volt" : "bg-line"}`} />}
          <span className={`h-full w-full flex-1 rounded-xl border p-4 ${i === nodes.length - 1 && on ? "border-volt bg-volt text-obsidian" : "border-line bg-obsidian"}`}><span className="block text-sm opacity-75">{k}</span><span className="font-semibold break-words">{v[0].toUpperCase() + v.slice(1)}</span></span>
        </li>
      ))}
    </ol>
  );
}

function Builder({ from, onClose }: { from: Config; onClose: () => void }) {
  const refresh = useRefresh();
  const [c, setC] = useState<Config>(from);
  const [on, setOn] = useState(true);
  const trig = (p: Partial<Config["trigger"]>) => setC({ ...c, trigger: { ...c.trigger, ...p } });
  const parts = describe(c);
  const save = useMutation({
    mutationFn: async () => {
      const made = await api.post<Auto>("/automations", { ...c, name: parts[2][0].toUpperCase() + parts[2].slice(1, 140) });
      if (on) await api.patch(`/automations/${made.id}`, { enabled: true });
    },
    onSuccess: () => { refresh(); onClose(); },
    onSettled: refresh,
  });
  const error = save.error instanceof ApiError ? save.error.message : "";
  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <fieldset className="space-y-3"><legend className="label">When</legend>
        <select className="input" aria-label="Trigger" value={c.trigger.type} onChange={(e) => trig({ type: e.target.value })}><option value="daily">Every day</option><option value="weekly">Every week</option><option value="once">On one date</option><option value="task_done">When I finish a task</option></select>
        <div className="flex flex-wrap gap-3">
          {c.trigger.type === "weekly" && <select className="input flex-1" aria-label="Day" value={c.trigger.weekday} onChange={(e) => trig({ weekday: Number(e.target.value) })}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select>}
          {c.trigger.type === "once" && <input required type="date" className="input flex-1" aria-label="Date" value={c.trigger.date ?? ""} onChange={(e) => trig({ date: e.target.value })} />}
          {c.trigger.type === "task_done" ? <input className="input" aria-label="Task title contains" placeholder="Title contains (leave empty for any task)" value={c.trigger.contains} onChange={(e) => trig({ contains: e.target.value })} /> : <input required type="time" className="input flex-1" aria-label="Time" value={c.trigger.time} onChange={(e) => trig({ time: e.target.value })} />}
        </div>
      </fieldset>
      <fieldset className="flex gap-3"><legend className="label">Only if</legend>
        <select className="input" aria-label="Condition" value={c.condition.type} onChange={(e) => setC({ ...c, condition: { ...c.condition, type: e.target.value } })}><option value="always">Always</option><option value="open_tasks_at_least">Open tasks are at least</option><option value="overdue_at_least">Overdue tasks are at least</option></select>
        {c.condition.type !== "always" && <input type="number" min={1} max={1000} className="input w-24" aria-label="Number of tasks" value={c.condition.count} onChange={(e) => setC({ ...c, condition: { ...c.condition, count: Number(e.target.value) } })} />}
      </fieldset>
      <fieldset className="space-y-3"><legend className="label">Do this</legend>
        <select className="input" aria-label="Action" value={c.action.type} onChange={(e) => setC({ ...c, action: { ...c.action, type: e.target.value } })}><option value="activity_report">Make a PDF report of my week</option><option value="create_task">Add a task</option><option value="reminder">Remind me</option></select>
        {c.action.type !== "activity_report" && <input required className="input" aria-label="Title" placeholder="What should it say?" value={c.action.title} onChange={(e) => setC({ ...c, action: { ...c.action, title: e.target.value } })} />}
      </fieldset>
      <Flow config={c} on={on} />
      <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5" checked={on} onChange={(e) => setOn(e.target.checked)} />Switch it on now</label>
      {error && <p role="alert" className="text-bad">{error}</p>}
      <div className="flex justify-end gap-3"><button type="button" className="btn btn-quiet" onClick={onClose}>Cancel</button><button className="btn btn-main" disabled={save.isPending}>Save automation</button></div>
    </form>
  );
}

export function Automations() {
  const refresh = useRefresh();
  const { data, error, refetch } = useQuery({ queryKey: ["automations"], queryFn: () => api.get<Auto[]>("/automations"), refetchInterval: 15_000 });
  const t = useT();
  const [building, setBuilding] = useState<Config | null>(null);
  const [doomed, setDoomed] = useState<Auto | null>(null);
  const toggle = useMutation({ mutationFn: (a: Auto) => api.patch(`/automations/${a.id}`, { enabled: !a.enabled }), onSettled: refresh });
  const run = useMutation({ mutationFn: (id: string) => api.post(`/automations/${id}/run`), onSettled: refresh });
  const remove = useMutation({ mutationFn: (id: string) => api.delete(`/automations/${id}`), onSettled: refresh });
  return (
    <div className="page">
      <PageHead title={t("Work that repeats itself")} action={<button className="btn btn-main" aria-label="New automation" onClick={() => setBuilding(RECIPES[0].config)}><Plus className="size-5" />{t("New automation")}</button>}>{t("Set something up once and stop thinking about it. Automations only act inside SAKSHAM, and never message anyone for you.")}</PageHead>
      {error ? <LoadError error={error} retry={() => void refetch()} /> : !data ? <Skeleton /> : data.length === 0 ? <Empty title={t("No automations yet")}><p className="text-muted">{t("Choose one of the ideas below, or build your own from a moment, a condition and an action.")}</p></Empty> : (
        <ul className="space-y-4">{data.map((a) => { const p = describe(a); return (
          <li key={a.id} className="panel p-5">
            <Flow config={a} on={a.enabled} />
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <div className="min-w-40 flex-1"><p className="text-sm text-muted">{!a.enabled ? "Paused" : a.next_run_at ? `Next: ${when(a.next_run_at)}` : "Waiting for a finished task"}</p></div>
              <button role="switch" aria-checked={a.enabled} aria-label={`Run automatically: ${p[2]}`} onClick={() => toggle.mutate(a)} className={`relative h-8 w-14 rounded-full transition-colors ${a.enabled ? "bg-volt" : "bg-edge"}`}><span className={`absolute top-1 left-1 size-6 rounded-full bg-obsidian transition-transform ${a.enabled ? "translate-x-6" : ""}`} /></button>
              <button className="btn btn-quiet" disabled={run.isPending} onClick={() => run.mutate(a.id)}>Run once now</button>
              <button className="icon-btn" aria-label={`Delete: ${p[2]}`} onClick={() => setDoomed(a)}><Trash2 className="size-5" /></button>
            </div>
            {a.runs.length > 0 && <ul className="mt-4 space-y-1 border-t border-line pt-3 text-sm">{a.runs.map((r) => <li key={r.id} className="flex flex-wrap gap-x-3"><span className="text-muted">{when(r.started_at)}</span><span className={r.status === "failed" ? "text-bad" : ""}>{r.error ?? r.summary}</span>{r.file_id && <a className="text-volt underline" href={`/api/files/${r.file_id}/download`}>Download report</a>}</li>)}</ul>}
          </li>
        ); })}</ul>
      )}
      <section className="mt-16">
        <h2 className="text-2xl font-semibold tracking-tight">{t("Ideas to start with")}</h2>
        <p className="mt-2 mb-8 max-w-2xl text-muted">{t("Each one opens in the builder, where you can change the time, the condition or the wording before you save.")}</p>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{RECIPES.map((r) => { const [when, condition, action] = describe(r.config); return (
          <li key={r.name} className="panel flex flex-col p-6"><h3 className="text-xl font-semibold tracking-tight">{t(r.name)}</h3><p className="mt-2 text-muted">{t(r.text)}</p>
            <p className="mt-5 mb-6 border-l-2 border-volt pl-4 text-sm text-soft">{when}{condition.replace(/^and /, ", if ")}, {action}.</p>
            <button className="btn btn-quiet mt-auto self-start" aria-label={`Use: ${r.name}`} onClick={() => setBuilding(r.config)}>{t("Use this")}</button></li>
        ); })}</ul>
      </section>
      <Guide page="automations" />
      <Dialog open={!!building} onClose={() => setBuilding(null)} title="New automation">{building && <Builder from={building} onClose={() => setBuilding(null)} />}</Dialog>
      <Confirm open={!!doomed} onClose={() => setDoomed(null)} title="Delete this automation?" body="It will stop, and its history will be removed." action="Delete" onConfirm={() => doomed && remove.mutate(doomed.id)} />
    </div>
  );
}
