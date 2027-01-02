"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, CircleAlert, Info } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { useMe, useT } from "@/lib/hooks";
import type { Finding, Me } from "@/lib/types";

const LOOK = { must: [CircleAlert, "text-bad"], check: [Info, "text-warn"], ok: [Check, "text-volt"] } as const;
const WORD = { must: "Needs a decision", check: "Worth knowing", ok: "Passed" } as const;

export function Findings({ items }: { items: Finding[] }) {
  const t = useT();
  return (
    <ul className="space-y-3">{items.map((x) => { const [Icon, tone] = LOOK[x.level]; return (
      <li key={x.key} className="flex gap-3"><Icon aria-label={t(WORD[x.level])} className={`mt-1 size-5 shrink-0 ${tone}`} />
        <div className="min-w-0"><p className={x.level === "ok" ? "" : "font-medium"}>{x.title}{x.accepted && <span className="font-normal text-muted">. {t("You chose to go ahead")}.</span>}</p>
          {x.text && <p className="text-sm text-muted">{x.text} {x.link && <Link className="link whitespace-nowrap" href={x.link}>{t("Open")}</Link>}</p>}</div></li>
    ); })}</ul>
  );
}

/** One affirmative tick. It is never ticked in advance. */
export function AgreeBox({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex items-start gap-3 text-sm text-soft">
      <input type="checkbox" className="mt-0.5 size-5 shrink-0" checked={on} onChange={(e) => onChange(e.target.checked)} />
      <span>I am 18 or older. I agree that SAKSHAM may use what I give it, and send it to Sarvam AI, to do the work I ask for. I have read the <Link href="/privacy" target="_blank" className="link">privacy notice</Link> and the <Link href="/terms" target="_blank" className="link">terms</Link>.</span>
    </label>
  );
}

export function useConsent() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (agreed: boolean) => api.post<Me>("/me/consent", { agreed }),
    onSuccess: (me) => { cache.setQueryData(["me"], me); void cache.invalidateQueries(); },
  });
}

/** For someone who has not agreed, or agreed to an older notice. Their files, tasks and deletion stay in reach. */
export function ConsentNeeded() {
  const { data: me } = useMe();
  const consent = useConsent();
  const [on, setOn] = useState(false);
  if (!me || me.consent.active) return null;
  return (
    <section aria-label="Agreement needed" className="border-b border-warn/50 bg-card px-5 py-5 sm:px-8 lg:px-10">
      <h2 className="h2">{me.consent.version ? "The privacy notice has changed" : "Before SAKSHAM can work for you"}</h2>
      <p className="mt-1 mb-4 text-muted">Nothing is sent to Sarvam until you agree. You can still see, download and delete what is here.</p>
      <div className="flex flex-wrap items-center gap-x-8 gap-y-4"><div className="max-w-3xl flex-1 basis-80"><AgreeBox on={on} onChange={setOn} /></div><button className="btn btn-main" disabled={!on || consent.isPending} onClick={() => consent.mutate(true)}>Agree and continue</button></div>
    </section>
  );
}
