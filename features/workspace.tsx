"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUp, Bookmark, FileText, History, LoaderCircle, Paperclip, Pencil, Plus, SendHorizontal, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Saathi } from "@/components/brand";
import { useToast } from "@/components/providers";
import { Confirm, Dialog, isBusy, LoadError, Skeleton, StatusText } from "@/components/ui";
import { Ledger, MicButton, PlanCard, QuestionForm, ResultCard, SpeakButton, StepList } from "@/components/work";
import { api } from "@/lib/api";
import { jobOf } from "@/lib/content";
import { useMe, useT } from "@/lib/hooks";
import { LANGUAGES } from "@/lib/languages";
import { useLive } from "@/lib/live";
import type { Conversation, ConversationInfo, Execution, Message } from "@/lib/types";

type Started = { conversation_id: string; execution_id: string };
type UploadInfo = { id: string; filename: string; status: "processing" | "ready" | "failed"; error: string | null };
const EXAMPLES = [
  "എനിക്ക് ഫുൾ സ്റ്റാക്ക് ഡെവലപ്‌മെന്റ് പഠിക്കാൻ ഒരു സ്റ്റഡി പ്ലാൻ വേണം",
  "Make a quotation for twenty office chairs",
  "मेरे क्लाइंट के लिए वेबसाइट का प्रपोज़ल तैयार करो",
];
const QUICK = [["study_plan", "Study plan"], ["quotation", "Quotation"], ["proposal", "Client proposal"], ["meeting_summary", "Meeting summary"], ["lesson_plan", "Lesson plan"], ["message_draft", "Message or email"]];

function Composer({ conversationId, initial, language, onStarted }: { conversationId?: string; initial: string; language: string; onStarted: (s: Started) => void }) {
  const t = useT();
  const toast = useToast();
  const [text, setText] = useState(initial);
  const [heard, setHeard] = useState("auto");
  const [upload, setUpload] = useState<UploadInfo | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const { data: progress } = useQuery({
    queryKey: ["upload", upload?.id], queryFn: () => api.get<UploadInfo>(`/uploads/${upload?.id}`),
    enabled: upload?.status === "processing", refetchInterval: (q) => (q.state.data?.status && q.state.data.status !== "processing" ? false : 2000),
  });
  const attached = progress ?? upload;
  useEffect(() => {
    const el = area.current;
    if (el) { el.style.height = "auto"; el.style.height = `${Math.min(el.scrollHeight, 220)}px`; }
  }, [text]);
  const send = useMutation({
    mutationFn: (body: string) => api.post<Started>("/instructions", {
      text: body, conversation_id: conversationId, upload_id: attached?.status === "ready" ? attached.id : undefined,
      language: heard === "auto" ? undefined : heard,
    }),
    onSuccess: (s) => { setText(""); setUpload(null); onStarted(s); },
  });
  const attach = async (f?: File) => {
    if (!f) return;
    const form = new FormData();
    form.append("file", f);
    form.append("language", heard === "auto" ? language : heard);
    try { setUpload(await api.post<UploadInfo>("/uploads", form)); } catch (e) { toast((e as Error).message, true); }
  };
  const submit = () => { if (text.trim() && !send.isPending && attached?.status !== "processing") send.mutate(text.trim()); };
  return (
    <form className="rounded-2xl border border-edge bg-card p-3 transition-colors focus-within:border-volt" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      {attached && (
        <p className="mb-2 flex items-center gap-2 rounded-lg bg-lift px-3 text-sm">
          {attached.status === "processing" ? <LoaderCircle className="size-4 animate-spin" /> : <FileText className="size-4" />}
          <span className="min-w-0 flex-1 truncate">{attached.filename}: {attached.status === "processing" ? "reading with Document AI" : attached.status === "ready" ? "ready to use" : attached.error}</span>
          <button type="button" className="icon-btn" aria-label="Remove document" onClick={() => setUpload(null)}><X className="size-4" /></button>
        </p>
      )}
      <textarea ref={area} rows={2} value={text} onChange={(e) => setText(e.target.value)} aria-label={t("Tell me what you need, in any language")}
        placeholder={t("Tell me what you need, in any language")} className="w-full resize-none bg-transparent px-2 py-1 text-lg placeholder:text-muted focus:outline-none"
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } }} />
      <div className="flex items-center gap-1">
        <input ref={file} type="file" hidden accept=".pdf,.png,.jpg,.jpeg,.txt" onChange={(e) => { void attach(e.target.files?.[0]); e.target.value = ""; }} />
        <button type="button" className="icon-btn" aria-label={t("Attach a document")} title={t("Attach a document")} onClick={() => file.current?.click()}><Paperclip className="size-5" /></button>
        <select aria-label="Language you are speaking" value={heard} onChange={(e) => setHeard(e.target.value)} className="min-h-11 min-w-0 rounded-lg bg-card px-2 text-muted">
          <option value="auto">Any language</option>
          {LANGUAGES.map(([c, native]) => <option key={c} value={c}>{native}</option>)}
        </select>
        <span className="flex-1" />
        <MicButton language={heard === "auto" ? "unknown" : heard} mode="instruction" onText={(said, lang) => { setText((x) => (x ? `${x} ${said}` : said)); if (LANGUAGES.some(([c]) => c === lang)) setHeard(lang); area.current?.focus(); }} />
        <button className="icon-btn !text-volt" disabled={!text.trim() || send.isPending} aria-label={t("Send")}>{send.isPending ? <LoaderCircle className="size-6 animate-spin" /> : <SendHorizontal className="size-6" />}</button>
      </div>
    </form>
  );
}

function Bubble({ m, onEdit }: { m: Message; onEdit: (text: string) => void }) {
  const mine = m.role === "user";
  return (
    <div className={`group flex items-start gap-2 ${mine ? "justify-end" : ""}`}>
      {!mine && <Saathi className="size-9 shrink-0" mood={m.meta.kind === "error" ? "sorry" : m.meta.kind === "result" ? "done" : "ready"} />}
      {mine && <button className="icon-btn opacity-60 group-hover:opacity-100" aria-label="Edit and send again" onClick={() => onEdit(m.content)}><Pencil className="size-4" /></button>}
      <p className={`max-w-[34rem] min-w-0 rounded-xl px-4 py-2 break-words whitespace-pre-wrap ${mine ? "rounded-br-none bg-lift" : m.meta.kind === "error" ? "border border-bad/50" : ""}`}>{m.content}</p>
      {!mine && <SpeakButton text={m.content} language={m.original_language} />}
    </div>
  );
}

function ExecutionCard({ ex, refresh }: { ex: Execution; refresh: () => void }) {
  const t = useT();
  const act = useMutation({ mutationFn: (what: "retry" | "cancel") => api.post(`/executions/${ex.id}/${what}`), onSettled: refresh });
  if (ex.workflow === "none") return null;
  return (
    <section aria-label={ex.title || "Task"} className="space-y-4 sm:pl-11">
      {ex.status === "needs_clarification" && <QuestionForm key={ex.questions.map((q) => q.key).join()} execution={ex} questions={ex.questions} onDone={refresh} />}
      {ex.status === "awaiting_approval" && <PlanCard execution={ex} onChange={refresh} />}
      {(isBusy(ex.status) || ex.status === "failed") && (
        <div className="panel rise space-y-4 p-5">
          <StatusText status={ex.status} />
          {ex.steps.length > 0 && <StepList steps={ex.steps} />}
          <div className="flex gap-3">
            {ex.status === "failed" && <button className="btn btn-main" disabled={act.isPending} onClick={() => act.mutate("retry")}>{t("Try again")}</button>}
            <button className="btn btn-quiet" disabled={act.isPending} onClick={() => act.mutate("cancel")}>{t("Cancel")}</button>
          </div>
        </div>
      )}
      {ex.status === "completed" && <ResultCard execution={ex} />}
      {ex.status === "cancelled" && <StatusText status="cancelled" />}
    </section>
  );
}

const LEGEND = [["Your words", "Quoted from what you said, and underlined.", "text-volt"], ["You answered", "You gave it when I asked.", "text-volt"], ["Assumption", "A small default that you can change.", "text-warn"], ["Missing", "I need it, so I will ask.", "text-bad"]];

function Waiting() {
  const t = useT();
  return (
    <>
      <p className="text-muted">{t("When you give a task, everything I know about it appears here, next to the words that prove it.")}</p>
      <dl className="mt-6 border-b border-line">{LEGEND.map(([k, v, tone]) => <div key={k} className="border-t border-line py-3.5"><dt className={`font-medium ${tone}`}>{t(k)}</dt><dd className="text-sm text-muted">{t(v)}</dd></div>)}</dl>
    </>
  );
}

function Known({ ex }: { ex?: Execution }) {
  const t = useT();
  const route = ex?.understanding.route;
  if (!ex || ex.workflow === "none" || !ex.workflow)
    return <Waiting />;
  return (
    <div className="space-y-4">
      <div><p className="text-lg font-semibold">{ex.title}</p><StatusText status={ex.status} /></div>
      {ex.understanding.summary && <p className="text-muted">{ex.understanding.summary}</p>}
      {route?.choice && <p className="text-sm text-muted">Sarvam Prism {route.agrees ? "agrees with this reading" : `would have read this as “${route.choice.replaceAll("_", " ")}”`} ({Math.round((route.confidence ?? 0) * 100)}% sure).</p>}
      <Ledger execution={ex} />
      <Link href={`/tasks/${ex.id}/execution`} className="btn btn-quiet w-full">{t("Full record")}</Link>
    </div>
  );
}

function HistoryList({ current, onPick }: { current?: string; onPick: () => void }) {
  const cache = useQueryClient();
  const router = useRouter();
  const t = useT();
  const [q, setQ] = useState("");
  const [doomed, setDoomed] = useState<ConversationInfo | null>(null);
  const { data } = useQuery({ queryKey: ["conversations", q], queryFn: () => api.get<ConversationInfo[]>(`/conversations?q=${encodeURIComponent(q)}`), placeholderData: (x) => x });
  const refresh = () => void cache.invalidateQueries({ queryKey: ["conversations"] });
  const save = useMutation({ mutationFn: (c: ConversationInfo) => api.patch(`/conversations/${c.id}`, { saved: !c.saved }), onSuccess: refresh });
  const remove = useMutation({ mutationFn: (id: string) => api.delete(`/conversations/${id}`), onSuccess: (_, id) => { refresh(); if (id === current) router.push("/workspace"); } });
  return (
    <div>
      <Link href="/workspace" onClick={onPick} className="btn btn-quiet mb-3 w-full lg:hidden"><Plus className="size-4" />{t("New task")}</Link>
      <input type="search" className="input mb-3" placeholder={t("Search")} aria-label="Search conversations" value={q} onChange={(e) => setQ(e.target.value)} />
      {!data ? <Skeleton /> : data.length === 0 ? <p className="text-muted">{q ? "Nothing matches." : "Your conversations will be listed here."}</p> : (
        <ul>
          {[...data].sort((a, b) => Number(b.saved) - Number(a.saved)).map((c) => (
            <li key={c.id} className={`flex items-center rounded-lg ${c.id === current ? "bg-lift" : "hover:bg-lift/50"}`}>
              <Link href={`/workspace?c=${c.id}`} onClick={onPick} className="min-w-0 flex-1 truncate py-2.5 pl-3">{c.title}</Link>
              <button className="icon-btn" aria-pressed={c.saved} aria-label={`Keep ${c.title}`} onClick={() => save.mutate(c)}><Bookmark className={`size-4 ${c.saved ? "fill-volt text-volt" : ""}`} /></button>
              <button className="icon-btn -ml-2" aria-label={`Delete ${c.title}`} onClick={() => setDoomed(c)}><Trash2 className="size-4" /></button>
            </li>
          ))}
        </ul>
      )}
      <Confirm open={!!doomed} onClose={() => setDoomed(null)} title="Delete this conversation?" body="The messages are removed for good. Files and tasks it created are kept." action="Delete" onConfirm={() => doomed && remove.mutate(doomed.id)} />
    </div>
  );
}

export function Workspace() {
  const t = useT();
  const router = useRouter();
  const params = useSearchParams();
  const cache = useQueryClient();
  const { data: me } = useMe();
  const id = params.get("c") ?? undefined;
  // The shell can mount before the query string is known, so read `q` on every render.
  const q = params.get("q") ?? "";
  const [draft, setDraft] = useState<{ text?: string; n: number }>({ n: 0 });
  const [panel, setPanel] = useState<"history" | "known" | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const { data, error, refetch } = useQuery({
    queryKey: ["conversation", id], queryFn: () => api.get<Conversation>(`/conversations/${id}`), enabled: !!id,
    refetchInterval: (q) => (q.state.data?.executions.some((e) => isBusy(e.status)) ? 2500 : false),
  });
  const latest = data?.executions.findLast((e) => e.workflow !== "none");
  const refresh = useCallback(() => {
    void cache.invalidateQueries({ queryKey: ["conversation", id] });
    void cache.invalidateQueries({ queryKey: ["conversations"] });
  }, [cache, id]);
  useLive(latest?.id, !!latest && isBusy(latest.status), refresh);
  const marker = `${data?.messages.length}-${latest?.status}`;
  useEffect(() => { if (data) end.current?.scrollIntoView({ block: "end", behavior: "smooth" }); }, [marker]); // eslint-disable-line react-hooks/exhaustive-deps
  const started = (s: Started) => {
    router.replace(`/workspace?c=${s.conversation_id}`);
    void cache.invalidateQueries({ queryKey: ["conversation", s.conversation_id] });
    void cache.invalidateQueries({ queryKey: ["conversations"] });
  };
  const template = useMutation({ mutationFn: (key: string) => api.post<Started>("/instructions", { template: key, language: me?.response_language }), onSuccess: started });
  if (!me) return null;
  const composer = <Composer key={`${id}-${draft.n}-${q}`} conversationId={id} initial={draft.text ?? q} language={me.response_language} onStarted={started} />;

  return (
    <div className="grid lg:h-[calc(100dvh-3.8125rem)] md:-mb-8 lg:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,1fr)_21rem]">
      <aside aria-label="Conversations" className="hidden overflow-y-auto border-r border-line p-4 lg:block"><HistoryList current={id} onPick={() => {}} /></aside>
      <div className="flex min-h-[calc(100dvh-9rem)] min-w-0 flex-col lg:min-h-0">
        <div className="flex items-center gap-2 border-b border-line px-4 py-1 xl:hidden">
          <button className="icon-btn lg:hidden" aria-label="Conversations" onClick={() => setPanel("history")}><History className="size-5" /></button>
          <p className="min-w-0 flex-1 truncate font-medium">{data?.title}</p>
          {latest && <button className="btn text-volt" onClick={() => setPanel("known")}>{t("What I know")}</button>}
        </div>
        {!id ? (
          <div className="overflow-y-auto"><div className="mx-auto w-full max-w-3xl px-5 py-10 lg:py-16">
            <h1 className="h1 mb-3">{t("What would you like to get done today?")}</h1>
            <p className="mb-8 text-lg text-muted">{t("Describe the result you want. I will ask for anything that is missing, and nothing is made until you approve the plan.")}</p>
            {composer}
            <h2 className="h3 mt-10 mb-2">{t("Try one of these")}</h2>
            <ul className="border-b border-line">{EXAMPLES.map((e) => <li key={e} className="border-t border-line"><button className="flex w-full items-center justify-between gap-4 py-3.5 text-left text-soft transition-colors hover:text-volt" onClick={() => setDraft((d) => ({ text: e, n: d.n + 1 }))}>{e}<ArrowUp aria-hidden className="size-4 shrink-0" /></button></li>)}</ul>
            <h2 className="h3 mt-10">{t("Or go straight to the questions")}</h2>
            <p className="mt-1 mb-4 text-muted">{t("These need no description. Pick one and fill in the details.")}</p>
            <ul className="grid gap-3 sm:grid-cols-2">{QUICK.map(([k, label]) => <li key={k}><button className="panel flex h-full w-full flex-col p-5 text-left transition-colors hover:border-edge hover:bg-lift" disabled={template.isPending} onClick={() => template.mutate(k)}><span className="font-semibold">{t(label)}</span><span className="mt-1 block text-sm text-muted">{jobOf(k)?.get.map((g) => t(g)).join(". ")}.</span></button></li>)}</ul>
          </div></div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-4 py-6">
              <div className="mx-auto max-w-3xl space-y-5">
                {error && <LoadError error={error} retry={() => void refetch()} />}
                {!data && !error && <Skeleton />}
                {data?.messages.map((m, i) => {
                  const mine = data.executions.find((e) => e.id === m.meta.execution_id);
                  const last = !data.messages.slice(i + 1).some((n) => n.meta.execution_id === m.meta.execution_id);
                  return <div key={m.id} className="space-y-4"><Bubble m={m} onEdit={(text) => setDraft((d) => ({ text, n: d.n + 1 }))} />{mine && last && !isBusy(mine.status) && <ExecutionCard ex={mine} refresh={refresh} />}</div>;
                })}
                {data?.executions.filter((e) => isBusy(e.status)).map((e) => <ExecutionCard key={e.id} ex={e} refresh={refresh} />)}
                <div ref={end} />
              </div>
            </div>
            <div className="sticky bottom-16 bg-obsidian p-3 md:bottom-0"><div className="mx-auto max-w-3xl">{composer}</div></div>
          </>
        )}
      </div>
      <aside aria-label={t("What I know")} className="hidden overflow-y-auto border-l border-line p-5 xl:block"><h2 className="h2 mb-4">{t("What I know")}</h2><Known ex={latest} /></aside>
      <Dialog open={panel !== null} onClose={() => setPanel(null)} title={panel === "history" ? "Conversations" : t("What I know")}>
        {panel === "history" ? <HistoryList current={id} onPick={() => setPanel(null)} /> : <Known ex={latest} />}
        <button className="btn btn-quiet mt-4 w-full" onClick={() => setPanel(null)}>Close</button>
      </Dialog>
    </div>
  );
}
