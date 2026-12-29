"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Download, LoaderCircle, Mic, Phone, PhoneOff, Square, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useToast } from "@/components/providers";
import { Guide, LoadError, PageHead, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { startWith } from "@/lib/content";
import { when } from "@/lib/format";
import { useMe, useRecorder, useT } from "@/lib/hooks";
import { DUBBED, langTag, nameOf } from "@/lib/languages";
import { startTalk, type Line } from "@/lib/talk";
import type { VoiceNote } from "@/lib/types";
import { toWav } from "@/lib/wav";

function Note({ job }: { job: VoiceNote }) {
  const t = useT();
  const toast = useToast();
  const cache = useQueryClient();
  const { data = job } = useQuery({
    queryKey: ["studio", job.id], queryFn: () => api.get<VoiceNote>(`/studio/${job.id}`), initialData: job,
    enabled: job.status === "running", refetchInterval: (q) => (q.state.data?.status === "running" ? 4000 : false),
  });
  const remove = async () => {
    try {
      await api.delete(`/studio/${job.id}`);
      void cache.invalidateQueries({ queryKey: ["voice-notes"] });
    } catch (e) { toast((e as Error).message, true); }
  };
  return (
    <li className="panel p-6">
      <div className="flex items-center gap-3">
        <h2 className="flex-1 font-semibold">{data.request.targets.map((c) => nameOf(c)?.[2]).join(", ")} <span className="font-normal text-muted">{when(data.created_at)}</span></h2>
        {data.status !== "running" && <button className="icon-btn" onClick={() => void remove()} aria-label="Delete this voice note"><Trash2 className="size-5" /></button>}
      </div>
      <div aria-live="polite">
        {data.status === "running" && <p className="mt-3 flex items-center gap-3 text-muted"><LoaderCircle aria-hidden className="size-5 animate-spin text-volt" />{t("Content Studio is saying it again in your voice. This takes about a minute.")}{data.result.progress ? ` ${data.result.progress}%` : ""}</p>}
        {data.status === "failed" && <p className="mt-3 text-bad">{data.error}</p>}
        {data.result.notes?.map((n) => {
          const src = `/api/studio/${data.id}/audio/${n.language}`;
          return (
            <div key={n.language} className="mt-5 border-t border-line pt-5">
              <p lang={langTag(n.language)} className="text-xl font-medium">{n.text}</p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <audio controls preload="none" src={src} aria-label={`Voice note in ${nameOf(n.language)?.[2]}`} className="h-11 min-w-0 flex-1" />
                <a href={src} download={`voice-note-${nameOf(n.language)?.[2]}.wav`} className="btn btn-quiet"><Download aria-hidden className="size-4" />{t("Download")}</a>
              </div>
            </div>
          );
        })}
      </div>
    </li>
  );
}

/** Shown only when the server has a Voice Agent. */
function Talk() {
  const t = useT();
  const toast = useToast();
  const [state, setState] = useState<"idle" | "connecting" | "live" | "ended">("idle");
  const [lines, setLines] = useState<Line[]>([]);
  const hangUp = useRef<(() => void) | null>(null);
  useEffect(() => () => hangUp.current?.(), []);
  const call = async () => {
    setLines([]);
    try {
      hangUp.current = await startTalk({ onLine: (l) => setLines((x) => [...x, l]), onState: setState, onError: (m) => toast(m, true) });
    } catch (e) {
      setState("idle");
      toast(e instanceof DOMException ? "Allow the microphone in your browser to talk." : (e as Error).message, true);
    }
  };
  const busy = state === "connecting" || state === "live";
  const said = lines.filter((l) => l.who === "you").map((l) => l.text).join(" ");
  return (
    <section className="panel mb-10 p-6 sm:p-8">
      <div className="flex flex-wrap items-center gap-5">
        <div className="min-w-60 flex-1"><h2 className="text-2xl font-semibold tracking-tight">{t("Talk it through")}</h2><p className="mt-1 text-muted">{t("Not sure how to put it? Talk to a Sarvam voice agent. What you say becomes a request you can check and send.")}</p></div>
        <button className={`btn ${busy ? "btn-quiet" : "btn-main"}`} onClick={() => (busy ? hangUp.current?.() : void call())} disabled={state === "connecting"}>{busy ? <PhoneOff aria-hidden className="size-5" /> : <Phone aria-hidden className="size-5" />}{t(state === "connecting" ? "Connecting" : busy ? "End the talk" : "Start talking")}</button>
      </div>
      {lines.length > 0 && <ul aria-live="polite" className="mt-6 max-h-80 space-y-3 overflow-y-auto border-t border-line pt-5">{lines.map((l, i) => <li key={i} className={l.who === "you" ? "font-medium" : "text-muted"}><span className="mr-2 text-sm text-volt">{l.who === "you" ? "You" : "SAKSHAM"}</span>{l.text}</li>)}</ul>}
      {state === "ended" && said && <Link href={startWith(said)} className="btn btn-main mt-5">{t("Make this a task")}<ArrowRight aria-hidden className="size-4" /></Link>}
    </section>
  );
}

export function VoiceNotes() {
  const t = useT();
  const toast = useToast();
  const { data: me } = useMe();
  const cache = useQueryClient();
  const [targets, setTargets] = useState<string[]>(["ta-IN"]);
  const [mine, setMine] = useState(false);
  const { data, error, refetch } = useQuery({ queryKey: ["voice-notes"], queryFn: () => api.get<VoiceNote[]>("/studio?kind=voice_note") });
  const rec = useRecorder(async (audio) => {
    const form = new FormData();
    form.append("file", await toWav(audio), "note.wav");
    form.append("targets", targets.join(","));
    form.append("own_voice", "true");
    const job = await api.post<VoiceNote>("/studio/voice-notes", form);
    cache.setQueryData<VoiceNote[]>(["voice-notes"], (old = []) => [job, ...old]);
  }, (m) => toast(m, true));
  const recording = rec.state === "recording";
  const pick = (code: string) => setTargets((x) => (x.includes(code) ? x.filter((c) => c !== code) : [...x, code].slice(-2)));
  return (
    <div className="page">
      <PageHead title={t("Voice notes")}>{t("Speak once in your language. Your customer hears the same words in theirs, and it still sounds like you.")}</PageHead>
      {me?.voice_agent && <Talk />}
      <section className="panel mb-10 p-6 sm:p-8">
        <h2 id="to" className="text-xl font-semibold tracking-tight">{t("Say it in")} <span className="font-normal text-muted">{t("(one or two)")}</span></h2>
        <div role="group" aria-labelledby="to" className="mt-4 flex flex-wrap gap-2">{DUBBED.map(([c, name, en]) => <button key={c} type="button" role="checkbox" aria-checked={targets.includes(c)} aria-label={en} lang={langTag(c)} disabled={rec.state !== "idle"} className="chip" onClick={() => pick(c)}>{name}</button>)}</div>
        <label className="mt-6 flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5" checked={mine} disabled={rec.state !== "idle"} onChange={(e) => setMine(e.target.checked)} />{t("This is my own voice, and Sarvam may copy it for this note.")}</label>
        <div className="mt-6 flex flex-wrap items-center gap-5">
          <button type="button" className="btn btn-main" disabled={rec.state === "processing" || !mine || !targets.length} onClick={recording ? rec.stop : () => void rec.start()}>
            {recording ? <Square aria-hidden className="size-4 fill-current" /> : rec.state === "processing" ? <LoaderCircle aria-hidden className="size-5 animate-spin" /> : <Mic aria-hidden className="size-5" />}{t(recording ? "Stop and send" : rec.state === "processing" ? "Sending" : "Record a voice note")}
          </button>
          <p role="status" className="text-muted tabular-nums">{recording ? `${t("Listening")} ${rec.seconds}/${rec.limit}s` : t("Up to 28 seconds. Do not say anything private you would not say on the phone.")}</p>
        </div>
      </section>
      {error ? <LoadError error={error} retry={() => void refetch()} /> : !data ? <Skeleton rows={2} /> : <ul className="space-y-4">{data.map((job) => <Note key={job.id} job={job} />)}</ul>}
      <Guide page="voice" />
    </div>
  );
}
