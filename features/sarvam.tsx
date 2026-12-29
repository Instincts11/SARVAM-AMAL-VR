"use client";

import { useQuery } from "@tanstack/react-query";
import { Guide, LoadError, PageHead, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { ALWAYS, PRODUCTS } from "@/lib/content";
import { when } from "@/lib/format";
import { useMe, useT } from "@/lib/hooks";
import type { SarvamCall } from "@/lib/types";

type Usage = { connected: boolean; products: { product: string; ok: number; error: number; latency_ms: number | null }[]; recent: SarvamCall[]; tokens: number };

export function SarvamUsage() {
  const t = useT();
  const { data: me } = useMe();
  const { data, error, refetch } = useQuery({ queryKey: ["sarvam"], queryFn: () => api.get<Usage>("/sarvam") });
  const by = new Map(data?.products.map((p) => [p.product, p]));
  return (
    <div className="page">
      <PageHead title={t("Sarvam inside")}>{t("Ten products share the work. Each number is a real request made for your account, and nothing is estimated.")}</PageHead>
      {error ? <LoadError error={error} retry={() => void refetch()} /> : !data ? <Skeleton rows={8} /> : (
        <>
          {data.tokens > 0 && <p className="mb-6 text-muted"><span className="font-semibold text-chalk tabular-nums">{data.tokens.toLocaleString("en-IN")}</span> tokens used by the language models for your work so far.</p>}
          {!data.connected && <p role="status" className="mb-6 border-l-4 border-warn pl-4">Sarvam is not connected on this server. Set SARVAM_API_KEY to turn it on.</p>}
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">{(me?.voice_agent ? PRODUCTS : ALWAYS).map((p) => { const u = by.get(p.name); return (
            <li key={p.name} className="panel flex flex-col p-6">
              <h2 className="text-lg font-semibold tracking-tight">{p.name}</h2><p className="text-volt">{t(p.job)}</p>
              <p className="mt-3 mb-6 text-sm text-muted">{t(p.text)}</p>
              <dl className="mt-auto grid grid-cols-3 border-t border-line pt-4">{([["Worked", u?.ok ?? 0, u?.ok ? "text-chalk" : "text-muted"], ["Failed", u?.error ?? 0, u?.error ? "text-bad" : "text-muted"], ["Average", u?.latency_ms ? `${(u.latency_ms / 1000).toFixed(1)}s` : "–", "text-muted"]] as const).map(([k, v, tone]) => <div key={k} className="flex flex-col-reverse"><dt className="text-sm text-muted">{t(k)}</dt><dd className={`figure text-2xl ${tone}`}>{v}</dd></div>)}</dl>
            </li>
          ); })}</ul>
          <h2 className="mt-16 mb-5 text-2xl font-semibold tracking-tight">{t("Latest requests")}</h2>
          {data.recent.length === 0 ? <p className="border-y border-line py-5 text-muted">{t("None yet. Give SAKSHAM a task, and each request to Sarvam will be listed here with its model, its result and its request number.")}</p> : <ul className="divide-y divide-line border-y border-line">{data.recent.map((c) => <li key={c.id} className="flex flex-wrap items-baseline gap-x-4 py-2"><span className="min-w-52 flex-1">{c.product} <span className="text-muted">{c.purpose}</span><span className="block font-mono text-xs break-all text-muted">{c.model}{c.request_id && `, ${c.request_id}`}</span></span><span className={c.status === "ok" ? "text-volt" : "text-bad"}>{c.status === "ok" ? "Worked" : `Failed${c.http_status ? ` (${c.http_status})` : ""}`}</span><span className="text-sm text-muted">{when(c.created_at)}</span></li>)}</ul>}
        </>
      )}
      <Guide page="sarvam" />
    </div>
  );
}
