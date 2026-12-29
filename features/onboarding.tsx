"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Saathi } from "@/components/brand";
import { LoadError, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { useMe } from "@/lib/hooks";
import { LANGUAGES, PROFESSIONS } from "@/lib/languages";
import type { Me } from "@/lib/types";

const Pick = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button type="button" role="radio" aria-checked={on} onClick={onClick} className="chip min-h-14 py-2 text-left">{children}</button>
);

export function Onboarding() {
  const { data: me, error, refetch } = useMe();
  const router = useRouter();
  useEffect(() => { if (error) router.replace("/sign-in"); }, [error, router]);
  return <main className="mx-auto flex min-h-dvh max-w-6xl flex-col justify-center p-6">{me ? <Steps me={me} /> : error ? <LoadError error={error} retry={() => void refetch()} /> : <Skeleton />}</main>;
}

const WHY = [
  "Menus, questions, documents and spoken replies will use it. You can still speak in any other language, and change this at any time.",
  "This decides which jobs are suggested first. Your name or business goes on the quotations and invoices you make.",
  "Choose how you would rather give tasks, and how long your documents should be. Both can be changed in Settings.",
];

function Steps({ me }: { me: Me }) {
  const router = useRouter();
  const cache = useQueryClient();
  const asked = useSearchParams().get("next") ?? "";
  const next = /^\/(?![/\\])/.test(asked) ? asked : "/dashboard";
  const [step, setStep] = useState(0);
  const [f, setF] = useState({ name: me.is_guest ? "" : me.name, profession: me.profession, organisation: me.organisation, language: me.response_language, interaction_mode: me.preferences.interaction_mode, output_style: me.preferences.output_style });
  const save = useMutation({
    mutationFn: () => api.patch<Me>("/me", { ...(f.name.trim() ? { name: f.name.trim() } : {}), profession: f.profession, organisation: f.organisation, preferred_language: f.language, response_language: f.language, interaction_mode: f.interaction_mode, output_style: f.output_style, onboarded: true, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone.replace("Asia/Calcutta", "Asia/Kolkata") }),
    onSuccess: (m) => { cache.setQueryData(["me"], m); router.replace(next); },
  });
  const pages = [
    ["Which language feels like home?", <div key="l" role="radiogroup" aria-label="Language" className="grid grid-cols-2 gap-2 sm:grid-cols-3">{LANGUAGES.map(([c, n, en]) => <Pick key={c} on={f.language === c} onClick={() => setF({ ...f, language: c })}>{n}{n !== en && <span className="block text-sm font-normal opacity-75">{en}</span>}</Pick>)}</div>],
    ["What work do you do?", <div key="p" className="space-y-5"><div role="radiogroup" aria-label="Work" className="grid grid-cols-2 gap-2 sm:grid-cols-3">{PROFESSIONS.map((p) => <Pick key={p} on={f.profession === p} onClick={() => setF({ ...f, profession: p })}>{p}</Pick>)}</div>
      <label className="block"><span className="label">Your name</span><input className="input" autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
      <label className="block"><span className="label">Business, school or organisation (optional)</span><input className="input" autoComplete="organization" value={f.organisation} onChange={(e) => setF({ ...f, organisation: e.target.value })} /><span className="text-sm text-muted">This name goes on quotations and invoices.</span></label></div>],
    ["How do you like to work?", <div key="w" className="space-y-5"><div role="radiogroup" aria-label="Speak or type" className="grid gap-2 sm:grid-cols-3">{[["voice", "I will mostly speak"], ["text", "I will mostly type"], ["both", "Both"]].map(([k, l]) => <Pick key={k} on={f.interaction_mode === k} onClick={() => setF({ ...f, interaction_mode: k })}>{l}</Pick>)}</div>
      <div role="radiogroup" aria-label="Writing style" className="grid gap-2 sm:grid-cols-2">{[["concise", "Keep documents short"], ["detailed", "Include more detail"]].map(([k, l]) => <Pick key={k} on={f.output_style === k} onClick={() => setF({ ...f, output_style: k })}>{l}</Pick>)}</div></div>],
  ] as const;
  const last = step === pages.length - 1;
  return (
    <form className="grid gap-10 gap-x-16 lg:grid-cols-[1fr_1.3fr]" onSubmit={(e) => { e.preventDefault(); if (last) save.mutate(); else setStep(step + 1); }}>
      <div className="flex flex-col gap-6 lg:justify-between">
        <div><h1 className="hx">{pages[step][0]}</h1><p className="lead mt-5 max-w-md">{WHY[step]}</p></div>
        <div className="flex items-end gap-5"><Saathi className="size-16 lg:size-24" /><p aria-label={`Step ${step + 1} of ${pages.length}`} className="figure text-5xl text-volt lg:text-6xl">{step + 1}<span className="text-2xl text-muted">/{pages.length}</span></p></div>
      </div>
      <div>
      <div key={step} className="rise min-h-72">{pages[step][1]}</div>
      <div className="mt-8 flex gap-3">
        {step > 0 && <button type="button" className="btn btn-quiet" onClick={() => setStep(step - 1)}>Back</button>}
        <button className="btn btn-main" disabled={save.isPending}>{last ? "Finish" : "Continue"}</button>
        <button type="button" className="btn ml-auto text-muted hover:text-chalk" disabled={save.isPending} onClick={() => save.mutate()}>Skip</button>
      </div>
      </div>
    </form>
  );
}
