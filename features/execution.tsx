"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { Saathi } from "@/components/brand";
import { Findings } from "@/components/compliance";
import { Confirm, isBusy, LoadError, Skeleton, StatusText } from "@/components/ui";
import { DocumentPreview, Files, Ledger, PlanCard, QuestionForm, StepIcon, Verification } from "@/components/work";
import { api } from "@/lib/api";
import { clock, when } from "@/lib/format";
import { useLive } from "@/lib/live";
import type { ExecutionDetail } from "@/lib/types";

const STAGES = ["Ask", "Understand", "Clarify", "Plan", "Execute", "Verify"];

/** Which stage the task has really reached, read from its recorded state. */
function Lifecycle({ ex }: { ex: ExecutionDetail }) {
  const at = ex.status === "completed" ? 6 : ex.status === "verifying" ? 5 : ex.steps.some((s) => s.status !== "pending" && s.status !== "skipped") || ex.status === "executing" ? 4
    : ex.status === "awaiting_approval" ? 3 : ex.status === "needs_clarification" ? 2 : ex.steps.length ? 3 : 1;
  const halted = ex.status === "failed" || ex.status === "cancelled";
  return (
    <ol className="mb-12 grid grid-cols-6 gap-1.5 border-y border-line py-6" aria-label="Progress">
      {STAGES.map((s, i) => (
        <li key={s} aria-current={i === at ? "step" : undefined}>
          <span className="block h-1.5 overflow-hidden rounded-full bg-line"><motion.span className={`block h-full rounded-full ${i === at && halted ? "bg-bad" : "bg-volt"}`} initial={false} animate={{ width: i < at ? "100%" : i === at ? "50%" : "0%" }} /></span>
          <span className={`mt-2 block text-xs font-semibold sm:visible sm:text-base ${i === Math.min(at, 5) ? "" : "invisible"} ${i <= at ? "" : "text-muted"}`}>{s}</span>
        </li>
      ))}
    </ol>
  );
}

export function ExecutionPage() {
  const { id } = useParams<{ id: string }>();
  const cache = useQueryClient();
  const { data: ex, error, refetch } = useQuery({
    queryKey: ["execution", id], queryFn: () => api.get<ExecutionDetail>(`/executions/${id}`),
    refetchInterval: (q) => (q.state.data && isBusy(q.state.data.status) ? 2500 : false),
  });
  const refresh = useCallback(() => void cache.invalidateQueries({ queryKey: ["execution", id] }), [cache, id]);
  useLive(id, !!ex && isBusy(ex.status), refresh);
  const act = useMutation({ mutationFn: (what: string) => api.post(`/executions/${id}/${what}`), onSettled: refresh });
  const router = useRouter();
  const [doomed, setDoomed] = useState(false);
  const remove = useMutation({ mutationFn: () => api.delete(`/executions/${id}`), onSuccess: () => { router.replace("/activity"); void cache.invalidateQueries({ predicate: (q) => q.queryKey[1] !== id }); } });
  if (error) return <div className="mx-auto max-w-2xl p-8"><LoadError error={error} retry={() => void refetch()} /></div>;
  if (!ex) return <div className="mx-auto max-w-5xl p-8"><Skeleton rows={6} /></div>;
  const v = ex.verification;
  const open = !["completed", "cancelled"].includes(ex.status);
  return (
    <div className="page">
      <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0"><h1 className="h1 break-words">{ex.title || "Your request"}</h1><p className="mt-2 flex flex-wrap gap-x-4 text-muted"><StatusText status={ex.status} /> Started {when(ex.created_at)}</p></div>
        <div className="flex flex-wrap gap-3">
          {ex.status === "completed" && <a className="btn btn-quiet" href={`/api/executions/${ex.id}/receipt`} download>Download receipt</a>}
          {ex.conversation_id && <Link className="btn btn-quiet" href={`/workspace?c=${ex.conversation_id}`}>Open conversation</Link>}
          {ex.status === "failed" && <button className="btn btn-main" onClick={() => act.mutate("retry")} disabled={act.isPending}>Try again</button>}
          {open && <button className="btn btn-quiet" onClick={() => act.mutate("cancel")} disabled={act.isPending}>Cancel</button>}
          {!isBusy(ex.status) && <button className="btn btn-bad" onClick={() => setDoomed(true)} disabled={remove.isPending}>Delete</button>}
        </div>
      </header>
      <Lifecycle ex={ex} />
      {ex.status === "failed" && <div role="alert" className="panel mb-8 flex items-center gap-4 border-bad/60 p-4"><Saathi mood="sorry" className="size-14 shrink-0" /><p>{ex.error_message} Finished steps are kept and will not run again.</p></div>}
      <div className="grid gap-10 lg:grid-cols-[1.6fr_1fr] xl:gap-16">
        <div className="min-w-0 space-y-10">
          {ex.instruction && <section><h2 className="h2 mb-2">What you asked</h2><blockquote className="text-2xl font-semibold whitespace-pre-line">{ex.instruction}</blockquote></section>}
          {ex.status === "needs_clarification" && <QuestionForm execution={ex} questions={ex.questions} onDone={refresh} />}
          {ex.status === "awaiting_approval" && <PlanCard execution={ex} onChange={refresh} />}
          {ex.steps.length > 0 && ex.status !== "awaiting_approval" && (
            <section>
              <h2 className="h2 mb-3">Steps</h2>
              <ol className="divide-y divide-line border-y border-line" aria-live="polite">{ex.steps.map((s) => (
                <li key={s.key} className="flex gap-4 py-3">
                  <span className="mt-1 flex size-5 shrink-0 items-center justify-center"><StepIcon status={s.status} /></span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{s.description}</p>
                    <p className="text-sm text-muted">{s.expected_output}. Tool: {s.tool_name.replaceAll("_", " ")}{s.attempts > 1 && `, ${s.attempts} attempts`}</p>
                    {s.error && <p className="text-bad">{s.error}</p>}
                  </div>
                  {s.completed_at && <span className="text-sm text-muted">{clock(s.completed_at)}</span>}
                </li>
              ))}</ol>
            </section>
          )}
          {v.checks && (
            <section><h2 className="h2 mb-3">Checked results: {v.passed} of {v.total} passed</h2><Verification execution={ex} />
              {(v.assumptions?.length || v.skipped?.length) ? <div className="mt-4 text-muted">{!!v.assumptions?.length && <p>Based on assumptions you approved: {ex.facts.filter((f) => v.assumptions?.includes(f.key)).map((f) => f.label.toLowerCase()).join(", ")}.</p>}{!!v.skipped?.length && <p>Not done, because you left it out: {v.skipped.join(", ")}.</p>}</div> : null}
            </section>
          )}
          {ex.compliance.length > 0 && ex.status !== "awaiting_approval" && <section><h2 className="h2 mb-3">Privacy and compliance, when you approved</h2><Findings items={ex.compliance} /></section>}
          {ex.files.length > 0 && <section><h2 className="h2 mb-3">Files</h2><Files files={ex.files} /></section>}
          {ex.result.document && <DocumentPreview doc={ex.result.document} />}
        </div>
        <div className="min-w-0 space-y-10">
          {ex.workflow && ex.workflow !== "none" && <section><h2 className="h2 mb-1">What SAKSHAM knew</h2><Ledger execution={ex} /></section>}
          <section><h2 className="h2 mb-3">What happened</h2>
            <ol className="space-y-3 border-l-2 border-line pl-5">{ex.events.map((e) => <li key={e.id} className="relative"><span className={`absolute top-2.5 -left-[1.6rem] size-2.5 rounded-full ${e.status === "error" ? "bg-bad" : "bg-volt"}`} />{e.summary}<span className="block text-sm text-muted">{clock(e.created_at)}</span></li>)}</ol>
          </section>
          <section><h2 className="h2 mb-3">Sarvam at work</h2>
            {ex.sarvam_calls.length === 0 ? <p className="text-muted">No Sarvam requests were needed so far.</p> : <ul className="space-y-2">{ex.sarvam_calls.map((c) => <li key={c.id} className="flex justify-between gap-3"><span>{c.product}<span className="block text-sm text-muted">{c.purpose}</span></span><span className={`shrink-0 text-sm tabular-nums ${c.status === "ok" ? "text-muted" : "text-bad"}`}>{c.status === "ok" ? `${(c.latency_ms / 1000).toFixed(1)} s` : "failed"}</span></li>)}</ul>}
          </section>
        </div>
      </div>
      <Confirm open={doomed} onClose={() => setDoomed(false)} title="Delete this piece of work?" body="The request, its details, files, reminders and record are removed for good. Tasks already on your list and the conversation stay." action="Delete" onConfirm={() => remove.mutate()} />
    </div>
  );
}
