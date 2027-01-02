"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, CircleAlert, Copy, Download, FileSpreadsheet, FileText, Lightbulb, LoaderCircle, Mic, Minus, Plus, Square, Trash2, Volume2, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { factText, plural, size } from "@/lib/format";
import { transcribe, useRecorder, useT } from "@/lib/hooks";
import { hasVoice } from "@/lib/languages";
import type { Check as CheckType, DocModel, Execution, Fact, FileInfo, Item, Question, Step, Value } from "@/lib/types";
import { Findings } from "./compliance";
import { useToast } from "./providers";

export function useRefresh() {
  const cache = useQueryClient();
  return () => void cache.invalidateQueries({ predicate: (q) => !["me", "ui", "templates"].includes(String(q.queryKey[0])) });
}

// ---- voice ------------------------------------------------------------------------------------------

export function MicButton({ language, mode, onText, big = false }: {
  language: string; mode: "instruction" | "notes"; onText: (text: string, language: string) => void; big?: boolean;
}) {
  const t = useT();
  const toast = useToast();
  const rec = useRecorder(async (audio) => {
    const r = await transcribe(audio, language, mode);
    onText(r.text, r.language);
    if (r.confidence !== null && r.confidence < 0.6) toast(t("I was not sure which language that was. Check the words before you send."));
  }, (m) => toast(m, true));
  const recording = rec.state === "recording";
  const label = recording ? t("Stop") : rec.state === "processing" ? t("Writing down what you said") : t("Speak");
  return (
    <span className="relative inline-flex shrink-0 items-center gap-2">
      {recording && <span aria-hidden className="absolute inset-y-0 right-0 aspect-square rounded-full bg-volt/40 transition-transform" style={{ transform: `scale(${1 + rec.level * 0.7})` }} />}
      <span role="status" className={recording ? "text-sm tabular-nums" : "sr-only"}>{recording ? `${t("Listening")} ${rec.seconds}/${rec.limit}s` : rec.state === "processing" ? label : ""}</span>
      <button type="button" onClick={recording ? rec.stop : () => void rec.start()} disabled={rec.state === "processing"} aria-label={label} title={label}
        className={`relative inline-flex items-center justify-center rounded-full transition-colors ${big ? "size-14" : "size-11"} ${recording ? "bg-chalk text-obsidian" : "bg-volt text-obsidian hover:bg-volt-deep"}`}>
        {recording ? <Square className="size-5 fill-current" /> : rec.state === "processing" ? <LoaderCircle className="size-6 animate-spin" /> : <Mic className="size-6" />}
      </button>
    </span>
  );
}

export function SpeakButton(props: { text: string; language: string }) {
  return hasVoice(props.language) ? <Speaking {...props} /> : null;
}

function Speaking({ text, language }: { text: string; language: string }) {
  const t = useT();
  const toast = useToast();
  const audio = useRef<HTMLAudioElement | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "playing">("idle");
  useEffect(() => () => audio.current?.pause(), []);
  const toggle = async () => {
    if (state === "playing") return audio.current?.pause();
    try {
      if (!audio.current) {
        setState("loading");
        const el = new Audio(URL.createObjectURL(await api.post<Blob>("/voice/speak", { text: text.slice(0, 2400), language })));
        el.onplay = () => setState("playing");
        el.onpause = el.onended = () => setState("idle");
        audio.current = el;
      }
      await audio.current.play();
    } catch (e) {
      setState("idle");
      toast((e as Error).message, true);
    }
  };
  const label = state === "playing" ? t("Pause") : t("Listen");
  return (
    <button type="button" className="icon-btn" onClick={toggle} disabled={state === "loading"} aria-label={label} title={label}>
      {state === "loading" ? <LoaderCircle className="size-4 animate-spin" /> : state === "playing" ? <Square className="size-4 fill-current" /> : <Volume2 className="size-5" />}
    </button>
  );
}

// ---- questions ----------------------------------------------------------------------------------------

type Answers = Record<string, Value>;

function ItemsInput({ value, onChange, bad }: { value: Item[]; onChange: (v: Item[]) => void; bad: boolean }) {
  const t = useT();
  const rows = value.length ? value : [{ name: "", quantity: "", unit_price: "" }];
  const set = (i: number, patch: Partial<Item>) => onChange(rows.map((r, n) => (n === i ? { ...r, ...patch } : r)));
  return (
    <div className="space-y-3">
      {rows.map((r, i) => (
        <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2 sm:grid-cols-[2fr_1fr_1.3fr_1fr_auto]">
          <label className="col-span-3 sm:col-span-1"><span className="text-sm text-muted">{t("Item")}</span>
            <input className="input" value={r.name} onChange={(e) => set(i, { name: e.target.value })} /></label>
          <label><span className="text-sm text-muted">{t("Quantity")}</span>
            <input className={`input ${bad && !r.quantity ? "border-bad" : ""}`} inputMode="decimal" value={r.quantity ?? ""} onChange={(e) => set(i, { quantity: e.target.value })} /></label>
          <label><span className="text-sm text-muted">{t("Price each (₹)")}</span>
            <input className={`input ${!r.unit_price ? (bad ? "border-bad" : "border-warn border-dashed") : ""}`} inputMode="decimal" value={r.unit_price ?? ""} onChange={(e) => set(i, { unit_price: e.target.value })} /></label>
          <label className="max-sm:col-span-2"><span className="text-sm text-muted">{t("HSN/SAC")}</span>
            <input className="input" inputMode="numeric" maxLength={8} placeholder={t("Optional")} value={r.hsn ?? ""} onChange={(e) => set(i, { hsn: e.target.value })} /></label>
          <button type="button" className="icon-btn" disabled={rows.length === 1} onClick={() => onChange(rows.filter((_, n) => n !== i))} aria-label={`Remove ${r.name || "item"}`}><Trash2 className="size-4" /></button>
        </div>
      ))}
      <button type="button" className="btn btn-quiet" onClick={() => onChange([...rows, { name: "", quantity: "", unit_price: "" }])}><Plus className="size-4" />{t("Add item")}</button>
    </div>
  );
}

function Input({ q, value, onChange, language, error, executionId, goal }: {
  q: Question; value: Value; onChange: (v: Value) => void; language: string; error?: string; executionId: string; goal: string;
}) {
  const t = useT();
  const id = `q-${executionId}-${q.key}`;
  const text = Array.isArray(value) ? (value as string[]).join(", ") : (value ?? "");
  const shared = { id, "aria-invalid": !!error, "aria-describedby": `${id}-help`, className: `input ${error ? "border-bad" : ""}` };
  const suggest = useMutation({
    mutationFn: () => api.post<{ items: string[] }>(`/executions/${executionId}/suggest`, { key: q.key, goal }),
    onSuccess: (r) => onChange(r.items),
  });
  if (q.kind === "items") return <ItemsInput value={(value as Item[]) ?? []} onChange={onChange} bad={!!error} />;
  if (q.kind === "choice" && q.options.length > 8)
    return <select {...shared} value={text} onChange={(e) => onChange(e.target.value)}><option value="">{t("Not set")}</option>{q.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>;
  if (q.kind === "choice")
    return (
      <div role="radiogroup" aria-labelledby={`${id}-label`} className="flex flex-wrap gap-2">
        {q.options.map((o) => (
          <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
            className="chip">{o.label}</button>
        ))}
      </div>
    );
  if (q.kind === "longtext")
    return (
      <div className="flex items-end gap-2">
        <textarea {...shared} rows={4} value={text} onChange={(e) => onChange(e.target.value)} />
        <MicButton language={language} mode="notes" onText={(said) => onChange(`${text}${text ? "\n" : ""}${said}`)} />
      </div>
    );
  if (q.kind === "list")
    return (
      <div className="flex flex-wrap gap-2">
        <input {...shared} className={`${shared.className} min-w-48 flex-1`} value={text} onChange={(e) => onChange(e.target.value)} />
        <button type="button" className="btn btn-quiet" disabled={suggest.isPending} onClick={() => suggest.mutate()}>
          {suggest.isPending ? <LoaderCircle className="size-4 animate-spin" /> : <Lightbulb className="size-4" />}{t("Suggest ideas")}
        </button>
      </div>
    );
  const type = q.kind === "date" ? "date" : q.kind === "datetime" ? "datetime-local" : "text";
  return <input {...shared} type={type} inputMode={q.kind === "number" || q.kind === "money" ? "decimal" : undefined} value={type === "datetime-local" ? text.slice(0, 16) : text} onChange={(e) => onChange(e.target.value)} />;
}

export function QuestionForm({ execution, questions, onDone, onCancel }: { execution: Execution; questions: Question[]; onDone: () => void; onCancel?: () => void }) {
  const t = useT();
  const [values, setValues] = useState<Answers>(() => Object.fromEntries(questions.map((q) => [q.key, q.value])));
  const save = useMutation({
    mutationFn: () => api.post<Execution>(`/executions/${execution.id}/answers`, { values }),
    onSuccess: onDone,
  });
  const errors = save.error instanceof ApiError ? save.error.fields : {};
  const goal = String(values.goal ?? execution.facts.find((f) => f.key === "goal")?.value ?? "");
  const field = (q: Question) => {
    const id = `q-${execution.id}-${q.key}`;
    return (
      <div key={q.key}>
        <label id={`${id}-label`} htmlFor={id} className="label">{q.question}{!q.required && <span className="font-normal text-muted"> ({t("Optional").toLowerCase()})</span>}</label>
        <Input q={q} value={values[q.key]} language={execution.language} error={errors[q.key]} executionId={execution.id} goal={goal}
          onChange={(v) => setValues((all) => ({ ...all, [q.key]: v }))} />
        <p id={`${id}-help`} className={`mt-1 text-sm ${errors[q.key] ? "text-bad" : "text-muted"}`}>{errors[q.key] ?? q.hint}</p>
      </div>
    );
  };
  const hidden = Object.entries(errors).filter(([k]) => !questions.some((q) => q.key === k));
  const required = questions.filter((q) => q.required);
  const rest = questions.filter((q) => !q.required);
  return (
    <form className="panel rise space-y-5 p-5" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      {required.map(field)}
      {rest.length > 0 && (
        <details open={required.length === 0 || rest.some((q) => errors[q.key])} className="border-t border-line pt-4">
          <summary className="font-medium text-muted hover:text-chalk">{t("Assumptions you can change")} ({rest.length})</summary>
          <div className="mt-4 space-y-5">{rest.map(field)}</div>
        </details>
      )}
      {hidden.map(([k, text]) => <p key={k} role="alert" className="text-bad">{text}</p>)}
      <div className="flex flex-wrap gap-3">
        <button className="btn btn-main" disabled={save.isPending}>{save.isPending && <LoaderCircle className="size-4 animate-spin" />}{t("Continue")}</button>
        {onCancel && <button type="button" className="btn btn-quiet" onClick={onCancel}>{t("Cancel")}</button>}
      </div>
    </form>
  );
}

// ---- the fact ledger --------------------------------------------------------------------------------------

const SOURCE: Record<Fact["source"], [string, string]> = {
  stated: ["Your words", "text-volt"], interpreted: ["I worked this out", "text-soft"], answered: ["You answered", "text-volt"],
  assumed: ["Assumption", "text-warn"], document: ["From your document, please check", "text-warn"], missing: ["Missing", "text-bad"],
};

export function Ledger({ execution }: { execution: Execution }) {
  const t = useT();
  const rejected = execution.understanding.rejected ?? [];
  const facts = execution.facts.filter((f) => f.source !== "missing" || f.required);
  return (
    <div>
      <dl className="divide-y divide-line">
        {facts.map((f) => (
          <div key={f.key} className="py-3">
            <dt className="flex justify-between gap-3 text-sm"><span className="text-muted">{t(f.label)}</span><span className={SOURCE[f.source][1]}>{t(SOURCE[f.source][0])}</span></dt>
            {f.source === "missing" ? <dd aria-hidden className="mt-2 h-5 w-32 rounded border-2 border-dashed border-edge" /> : (
              <dd className="break-words">
                <span className="font-medium">{factText(f)}</span>
                {f.evidence && <q className="proof mt-1 block text-sm text-muted">{f.evidence}</q>}
              </dd>
            )}
          </div>
        ))}
      </dl>
      {rejected.length > 0 && (
        <details className="mt-3 rounded-lg border border-line p-3 text-sm">
          <summary className="font-medium">{plural(rejected.length, "guess", "guesses")} blocked</summary>
          <p className="mt-2 text-muted">The model proposed these, but your words did not prove them.</p>
          <ul className="mt-2 space-y-1">{rejected.map((r, i) => <li key={i}><s>{r.value}</s> <span className="text-muted">({r.reason})</span></li>)}</ul>
        </details>
      )}
    </div>
  );
}

// ---- plan and approval ---------------------------------------------------------------------------------------

export function StepIcon({ status }: { status: Step["status"] }) {
  if (status === "done") return <Check className="size-5 text-volt" aria-label="Done" />;
  if (status === "running") return <LoaderCircle className="size-5 animate-spin text-volt" aria-label="Working" />;
  if (status === "failed") return <X className="size-5 text-bad" aria-label="Failed" />;
  if (status === "skipped") return <Minus className="size-5 text-muted" aria-label="Skipped" />;
  return <span className="m-1 size-3 rounded-full border-2 border-edge" role="img" aria-label="Not started" />;
}

export function PlanCard({ execution, onChange }: { execution: Execution; onChange: () => void }) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [skip, setSkip] = useState<string[]>([]);
  const [accepted, setAccepted] = useState<string[]>([]);
  const must = execution.compliance.filter((c) => c.level === "must");
  const approve = useMutation({ mutationFn: () => api.post(`/executions/${execution.id}/approve`, { skip, accept: accepted, version: execution.plan_version }), onSettled: onChange });
  const cancel = useMutation({ mutationFn: () => api.post(`/executions/${execution.id}/cancel`), onSettled: onChange });
  if (editing)
    return (
      <QuestionForm execution={execution} onCancel={() => setEditing(false)} onDone={() => { setEditing(false); onChange(); }}
        questions={execution.facts.map((f) => ({ ...f, question: f.label, hint: "", assumed: false, min: null, max: null, required: f.required }))} />
    );
  const p = execution.preview;
  return (
    <div className="panel rise p-5">
      <h3 className="h2">{t("The plan")}</h3>
      {p && (
        <table className="my-4 w-full text-left tabular-nums">
          <tbody>
            {p.lines.map((l, i) => <tr key={i} className="border-b border-line"><td className="py-2 pr-2">{l.name}<span className="block text-sm text-muted">{l.quantity} × {l.unit_price}</span></td><td className="text-right">{l.amount}</td></tr>)}
            {p.taxes.map((x) => <tr key={x.name}><td className="pt-2 text-muted">{x.name} {x.rate}% on items{p.tax_delivery ? " and delivery" : ""}</td><td className="pt-2 text-right">{x.amount}</td></tr>)}
            <tr><td className="text-muted">Delivery</td><td className="text-right">{p.delivery}</td></tr>
            <tr className="text-xl font-semibold text-volt"><td className="pt-1">Total</td><td className="pt-1 text-right">{p.total}</td></tr>
          </tbody>
        </table>
      )}
      <ol className="my-4 space-y-1">
        {execution.steps.map((s) => (
          <li key={s.key}>
            <label className={`flex min-h-11 items-center gap-3 ${s.optional ? "cursor-pointer" : ""}`}>
              <input type="checkbox" className="size-5" checked={!skip.includes(s.key)} disabled={!s.optional}
                onChange={(e) => setSkip((all) => (e.target.checked ? all.filter((k) => k !== s.key) : [...all, s.key]))} />
              <span className={skip.includes(s.key) ? "text-muted line-through" : ""}>{s.description}</span>
              {s.optional && <span className="text-sm text-muted">{t("Optional").toLowerCase()}</span>}
            </label>
          </li>
        ))}
      </ol>
      <section aria-label={t("Privacy and compliance")} className="my-5 rounded-lg border border-line bg-obsidian p-4">
        <h4 className="mb-3 font-semibold">{t("Privacy and compliance")}</h4>
        <Findings items={execution.compliance} />
        {must.map((c) => (
          <label key={c.key} className="mt-4 flex items-start gap-3 border-t border-line pt-4">
            <input type="checkbox" className="mt-0.5 size-5 shrink-0" checked={accepted.includes(c.key)} onChange={(e) => setAccepted((all) => (e.target.checked ? [...all, c.key] : all.filter((k) => k !== c.key)))} />
            <span>{t("Go ahead anyway")}: {c.title}</span>
          </label>
        ))}
      </section>
      <p className="mb-4 text-sm text-muted">{t("Nothing happens until you approve")}.</p>
      <div className="flex flex-wrap gap-3">
        <button className="btn btn-main" onClick={() => approve.mutate()} disabled={approve.isPending || approve.isSuccess || must.some((c) => !accepted.includes(c.key))}><Check className="size-5" />{t("Approve and start")}</button>
        <button className="btn btn-quiet" onClick={() => setEditing(true)}>{t("Change details")}</button>
        <button className="btn text-muted hover:text-chalk" onClick={() => cancel.mutate()}>{t("Cancel")}</button>
      </div>
    </div>
  );
}

export function StepList({ steps }: { steps: Step[] }) {
  return (
    <ol className="space-y-2" aria-live="polite">
      {steps.map((s) => (
        <li key={s.key} className="flex items-start gap-3">
          <span className="mt-1 flex size-5 shrink-0 items-center justify-center"><StepIcon status={s.status} /></span>
          <span className={s.status === "pending" || s.status === "skipped" ? "text-muted" : ""}>{s.description}{s.error && <span className="block text-sm text-bad">{s.error}</span>}</span>
        </li>
      ))}
    </ol>
  );
}

// ---- results ----------------------------------------------------------------------------------------------------

export function Files({ files }: { files: FileInfo[] }) {
  const t = useT();
  return (
    <ul className="space-y-2">
      {files.map((f) => (
        <li key={f.id}>
          <a href={`/api/files/${f.id}/download`} download className="flex min-h-14 items-center gap-3 rounded-lg border border-line px-4 py-2 hover:border-volt hover:bg-lift">
            {f.file_type === "xlsx" ? <FileSpreadsheet className="size-6 shrink-0 text-volt" /> : <FileText className="size-6 shrink-0 text-volt" />}
            <span className="min-w-0 flex-1"><span className="block truncate font-medium">{f.filename}</span><span className="text-sm text-muted">{f.file_type.toUpperCase()}, {size(f.size)}{f.verification_status === "verified" && ", opened and checked"}</span></span>
            <Download className="size-5 shrink-0" aria-label={t("Download")} />
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Shows the document as it is: ink on paper, not another dark card. */
export function DocumentPreview({ doc }: { doc: DocModel }) {
  return (
    <article className="max-h-[34rem] overflow-auto rounded-xl bg-chalk p-5 text-obsidian shadow-lg shadow-black/40 sm:p-8">
      <h3 className="text-2xl font-bold">{doc.title}</h3>
      {doc.subtitle && <p className="text-moss">{doc.subtitle}</p>}
      {doc.meta.length > 0 && <dl className="my-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1">{doc.meta.map(([k, v]) => <div key={k} className="contents"><dt className="text-obsidian/70">{k}</dt><dd className="font-medium">{v}</dd></div>)}</dl>}
      {doc.sections.map((s, i) => (
        <section key={i} className="mt-4">
          {s.heading && <h4 className="text-lg font-semibold text-moss">{s.heading}</h4>}
          {s.paragraphs.map((p, n) => <p key={n} className="mt-2 whitespace-pre-line">{p}</p>)}
          {s.bullets.length > 0 && <ul className="mt-2 list-disc pl-5">{s.bullets.map((b, n) => <li key={n}>{b}</li>)}</ul>}
          {s.table && (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left tabular-nums">
                <thead className="border-b-2 border-obsidian"><tr>{s.table.columns.map((c, n) => <th key={n} scope="col" className={`py-1 pr-4 ${s.table?.numeric?.includes(n) ? "text-right" : ""}`}>{c}</th>)}</tr></thead>
                <tbody>{s.table.rows.map((r, n) => <tr key={n} className="border-b border-obsidian/15">{r.map((c, m) => <td key={m} className={`py-1.5 pr-4 align-top ${s.table?.numeric?.includes(m) ? "text-right whitespace-nowrap" : ""}`}>{c}</td>)}</tr>)}</tbody>
              </table>
            </div>
          )}
        </section>
      ))}
      {doc.totals.length > 0 && <dl className="mt-4 ml-auto grid max-w-xs grid-cols-2 gap-y-1 text-right tabular-nums">{doc.totals.map(([k, v], i) => <div key={k} className={`contents ${i === doc.totals.length - 1 ? "text-lg font-bold" : ""}`}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
      {doc.footer && <p className="mt-4 text-sm text-obsidian/70">{doc.footer}</p>}
    </article>
  );
}

export function docText(doc: DocModel) {
  return [doc.title, ...doc.sections.flatMap((s) => [s.heading, ...s.paragraphs, ...s.bullets.map((b) => `• ${b}`), ...(s.table?.rows.map((r) => r.join("\t")) ?? [])]), ...doc.totals.map((t) => t.join(": "))].filter(Boolean).join("\n");
}

export function CopyButton({ text }: { text: string }) {
  const t = useT();
  const toast = useToast();
  return <button className="btn btn-quiet" onClick={() => navigator.clipboard.writeText(text).then(() => toast(t("Copied")), () => toast("Your browser blocked copying.", true))}><Copy className="size-4" />{t("Copy")}</button>;
}

const percent = (n: number) => `${Math.round(n * 100)}%`;

export function Verification({ execution }: { execution: Execution }) {
  const v = execution.verification;
  if (!v.checks) return null;
  const seen = new Map<string, CheckType>();
  v.checks.forEach((c) => seen.set(`${c.name}${c.detail}`, c));
  const j = v.judgement ?? {};
  const doubtful = (j.invented ?? 0) > 0.5 || (j.fulfils ?? 1) < 0.5;
  return (
    <div className="space-y-3">
      <ul className="space-y-2">
        {[...seen.values()].map((c, i) => (
          <li key={i} className="flex gap-3">{c.passed ? <Check className="mt-1 size-5 shrink-0 text-volt" /> : <X className="mt-1 size-5 shrink-0 text-bad" />}<span>{c.name}{c.detail && <span className="text-muted">: {c.detail}</span>}</span></li>
        ))}
      </ul>
      {j.fulfils !== undefined && (
        <p className={`flex gap-3 border-t border-line pt-3 ${doubtful ? "text-warn" : ""}`}>
          {doubtful && <CircleAlert className="mt-1 size-5 shrink-0" />}
          <span>Sarvam Prism, judging separately: {percent(j.fulfils)} likely to do what you asked, {percent(j.invented ?? 0)} likely to contain something you did not supply.{doubtful && " Read it carefully before you use it."}</span>
        </p>
      )}
      {j.unavailable && <p className="border-t border-line pt-3 text-sm text-muted">No second opinion from Sarvam Prism. {j.unavailable}</p>}
    </div>
  );
}

export function ResultCard({ execution }: { execution: Execution }) {
  const t = useT();
  const { document: doc, tasks, reminders } = execution.result;
  return (
    <div className="rise space-y-4">
      {doc && <DocumentPreview doc={doc} />}
      {execution.files.length > 0 && <Files files={execution.files} />}
      <div className="flex flex-wrap gap-3">
        {doc && <CopyButton text={docText(doc)} />}
        {!!tasks && <Link className="btn btn-quiet" href="/tasks">See {plural(tasks, "task")}{reminders ? ` and ${plural(reminders, "reminder")}` : ""}</Link>}
        <Link className="btn btn-quiet" href={`/tasks/${execution.id}/execution`}>{t("Checked results")}: {execution.verification.passed}/{execution.verification.total}</Link>
      </div>
    </div>
  );
}
