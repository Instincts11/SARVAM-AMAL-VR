"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { Confirm, Dialog, Empty, Guide, LoadError, PageHead, Skeleton } from "@/components/ui";
import { useRefresh } from "@/components/work";
import { api } from "@/lib/api";
import { day } from "@/lib/format";
import { useT } from "@/lib/hooks";
import type { Task } from "@/lib/types";
import { TaskRow } from "./dashboard";

const STARTERS = [
  ["Prepare for an exam", "One task for each study day, with more time for the subjects that matter most.", "Create a study plan for my exams"],
  ["Run a season or a project", "Your activities, spread in order between a start date and a finish date.", "Organise my work for this season"],
  ["Follow up after a meeting", "The actions in your notes become tasks, so nobody has to remember them.", "Summarise my meeting notes and list the follow-ups"],
];
const COLUMNS = [["todo", "To do"], ["in_progress", "In progress"], ["done", "Done"]] as const;
const local = (iso: string | null) => { if (!iso) return ""; const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16); };
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

function Editor({ task, parent, onClose }: { task: Task | null; parent?: string; onClose: () => void }) {
  const refresh = useRefresh();
  const [f, setF] = useState({ title: task?.title ?? "", description: task?.description ?? "", priority: task?.priority ?? "medium", status: task?.status ?? "todo", due: local(task?.due_at ?? null) });
  const save = useMutation({
    mutationFn: () => {
      const body = { title: f.title, description: f.description, priority: f.priority, status: f.status, due_at: f.due ? new Date(f.due).toISOString() : null };
      return task ? api.patch(`/tasks/${task.id}`, body) : api.post("/tasks", { ...body, parent_id: parent });
    },
    onSuccess: () => { refresh(); onClose(); },
  });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <label className="block"><span className="label">Title</span><input autoFocus required maxLength={300} className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
      <label className="block"><span className="label">Notes</span><textarea rows={3} className="input" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label><span className="label">Due</span><input type="datetime-local" className="input" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} /></label>
        <label><span className="label">Priority</span><select className="input" value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value as Task["priority"] })}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
      </div>
      <div className="flex justify-end gap-3"><button type="button" className="btn btn-quiet" onClick={onClose}>Cancel</button><button className="btn btn-main" disabled={save.isPending}>Save task</button></div>
    </form>
  );
}

function Calendar({ tasks, onOpen }: { tasks: Task[]; onOpen: (t: Task) => void }) {
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const first = new Date(month.getFullYear(), month.getMonth(), 1 - ((month.getDay() + 6) % 7));
  const cells = Array.from({ length: 42 }, (_, i) => new Date(first.getFullYear(), first.getMonth(), first.getDate() + i));
  const by = Map.groupBy(tasks.filter((t) => t.due_at), (t) => dayKey(new Date(t.due_at!)));
  const move = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
  const today = dayKey(new Date());
  return (
    <div>
      <div className="mb-3 flex items-center gap-2"><button className="icon-btn" onClick={() => move(-1)} aria-label="Previous month"><ChevronLeft /></button><p className="min-w-40 text-center font-semibold" aria-live="polite">{month.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</p><button className="icon-btn" onClick={() => move(1)} aria-label="Next month"><ChevronRight /></button></div>
      <div className="overflow-x-auto"><div className="grid min-w-[42rem] grid-cols-7 border-t border-l border-line">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <p key={d} className="border-r border-b border-line p-2 text-sm text-muted">{d}</p>)}
        {cells.map((d) => (
          <div key={d.toISOString()} className={`min-h-24 border-r border-b border-line p-1.5 ${d.getMonth() !== month.getMonth() ? "opacity-40" : ""}`}>
            <span className={`text-sm ${dayKey(d) === today ? "rounded bg-volt px-1.5 font-bold text-obsidian" : "text-muted"}`}>{d.getDate()}</span>
            {(by.get(dayKey(d)) ?? []).slice(0, 3).map((t) => <button key={t.id} onClick={() => onOpen(t)} className={`mt-1 block w-full truncate rounded bg-lift px-1.5 py-1 text-left text-sm hover:text-volt ${t.status === "done" ? "text-muted line-through" : ""}`}>{t.title}</button>)}
            {(by.get(dayKey(d))?.length ?? 0) > 3 && <p className="text-xs text-muted">and {by.get(dayKey(d))!.length - 3} more</p>}
          </div>
        ))}
      </div></div>
    </div>
  );
}

export function Tasks() {
  const t = useT();
  const refresh = useRefresh();
  const { data, error, refetch } = useQuery({ queryKey: ["tasks"], queryFn: () => api.get<Task[]>("/tasks") });
  const [view, setView] = useState<"Board" | "List" | "Calendar">("Board");
  const [q, setQ] = useState("");
  const [priority, setPriority] = useState("");
  const [sort, setSort] = useState("due");
  const [edit, setEdit] = useState<{ task: Task | null; parent?: string } | null>(null);
  const [doomed, setDoomed] = useState<Task | null>(null);
  const remove = useMutation({ mutationFn: (id: string) => api.delete(`/tasks/${id}`), onSettled: refresh });
  const move = useMutation({ mutationFn: ({ id, status }: { id: string; status: string }) => api.patch(`/tasks/${id}`, { status }), onSettled: refresh });
  const rank = { high: 0, medium: 1, low: 2 };
  const shown = (data ?? []).filter((x) => `${x.title} ${x.description}`.toLowerCase().includes(q.toLowerCase()) && (!priority || x.priority === priority))
    .sort((a, b) => (sort === "priority" ? rank[a.priority] - rank[b.priority] : sort === "title" ? a.title.localeCompare(b.title) : 0));
  const titles = new Map((data ?? []).map((x) => [x.id, x]));
  const card = (x: Task) => {
    const before = x.depends_on_id ? titles.get(x.depends_on_id) : null;
    return (
      <motion.li layout="position" layoutId={x.id} key={x.id} className={`rounded-xl border bg-card p-4 ${x.priority === "high" && x.status !== "done" ? "border-edge" : "border-line"}`}>
        <p className={`font-medium break-words ${x.status === "done" ? "text-muted line-through" : ""}`}>{x.title}</p>
        {x.description && <p className="text-sm break-words text-muted">{x.description}</p>}
        <p className="mt-1 text-sm text-muted">{x.due_at ? `Due ${day(x.due_at)}` : "No date"}{x.priority === "high" && <span className="text-warn">, high priority</span>}</p>
        {before && before.status !== "done" && <p className="mt-1 text-sm text-warn">After: {before.title}</p>}
        <div className="mt-2 flex items-center">
          <select aria-label={`Status of ${x.title}`} className="min-h-10 min-w-0 flex-1 rounded border border-line bg-coal px-2 text-sm" value={x.status} onChange={(e) => move.mutate({ id: x.id, status: e.target.value })}>{COLUMNS.map(([k, l]) => <option key={k} value={k}>{t(l)}</option>)}</select>
          <button className="icon-btn" aria-label={`Add a step to ${x.title}`} title="Add a step" onClick={() => setEdit({ task: null, parent: x.id })}><Plus className="size-4" /></button>
          <button className="icon-btn" aria-label={`Edit ${x.title}`} onClick={() => setEdit({ task: x })}><Pencil className="size-4" /></button>
          <button className="icon-btn" aria-label={`Delete ${x.title}`} onClick={() => setDoomed(x)}><Trash2 className="size-4" /></button>
        </div>
        {x.parent_id && <p className="text-sm text-muted">Part of: {titles.get(x.parent_id)?.title}</p>}
        {x.execution_id && <Link className="text-sm text-volt underline" href={`/tasks/${x.execution_id}/execution`}>How this was made</Link>}
      </motion.li>
    );
  };
  return (
    <div className="page">
      <PageHead title={t("Your work, under control")} action={<button className="btn btn-main" onClick={() => setEdit({ task: null })}><Plus className="size-5" />{t("Add task")}</button>}>{t("Everything you have to do, whether you added it yourself or SAKSHAM made it from a plan.")}</PageHead>
      <div className="mb-6 flex flex-wrap gap-3">
        <div role="group" aria-label="View" className="flex rounded-lg border border-line p-1">{(["Board", "List", "Calendar"] as const).map((v) => <button key={v} aria-pressed={view === v} onClick={() => setView(v)} className={`min-h-9 rounded-lg px-4 ${view === v ? "bg-lift font-semibold text-chalk" : "text-muted hover:text-chalk"}`}>{t(v)}</button>)}</div>
        <input type="search" className="input w-auto min-w-40 flex-1" placeholder={t("Search")} aria-label="Search tasks" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input w-auto" aria-label="Priority" value={priority} onChange={(e) => setPriority(e.target.value)}><option value="">Any priority</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select>
        <select className="input w-auto" aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value)}><option value="due">Due first</option><option value="priority">Priority</option><option value="title">Title</option></select>
      </div>
      {error ? <LoadError error={error} retry={() => void refetch()} /> : !data ? <Skeleton rows={5} /> : data.length === 0 ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-3"><Empty title={t("No tasks yet")}><p className="text-muted">{t("Tell me a goal, and I will turn it into tasks with dates.")}</p><Link className="btn btn-main" href="/workspace">{t("Give me a goal")}</Link></Empty></div>
          {STARTERS.map(([name, text, ask]) => <Link key={ask} href={`/workspace?q=${encodeURIComponent(ask)}`} className="panel p-6 transition-colors hover:border-edge hover:bg-lift"><span className="text-xl font-semibold tracking-tight">{t(name)}</span><span className="mt-2 block text-muted">{t(text)}</span><span className="mt-5 block text-volt">“{t(ask)}”</span></Link>)}
        </div>
      ) : view === "Calendar" ? <Calendar tasks={shown} onOpen={(task) => setEdit({ task })} /> : view === "List" ? (
        <ul>{shown.map((x) => <TaskRow key={x.id} task={x} />)}</ul>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">{COLUMNS.map(([k, l]) => { const items = shown.filter((x) => x.status === k); return (
          <section key={k}><h2 className={`mb-4 flex items-end justify-between border-b pb-3 text-lg font-semibold ${k === "in_progress" ? "border-volt" : "border-line"}`}>{t(l)}<span className="figure text-3xl text-muted">{items.length}</span></h2><ul className="space-y-2">{items.map(card)}</ul></section>
        ); })}</div>
      )}
      <Guide page="tasks" />
      <Dialog open={!!edit} onClose={() => setEdit(null)} title={edit?.task ? "Edit task" : edit?.parent ? "Add a step" : "Add a task"}>{edit && <Editor task={edit.task} parent={edit.parent} onClose={() => setEdit(null)} />}</Dialog>
      <Confirm open={!!doomed} onClose={() => setDoomed(null)} title="Delete this task?" body={`“${doomed?.title}” and its steps will be removed for good.`} action="Delete" onConfirm={() => doomed && remove.mutate(doomed.id)} />
    </div>
  );
}
