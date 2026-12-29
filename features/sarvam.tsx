"use client";

import { useQuery } from "@tanstack/react-query";
import { LoadError, PageHead, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { when } from "@/lib/format";
import type { SarvamCall } from "@/lib/types";

const ROLES = [
  ["Saaras", "Turns your speech into text, in the language you speak."],
  ["Sarvam 105B", "Reads the request, quotes the words behind each fact, and writes drafts."],
  ["Sarvam Prism", "Gives an independent opinion, with a probability, on what you asked for and on the finished work."],
  ["Token Factory", "A different model reviews each draft, and stands in if Sarvam 105B is overloaded."],
  ["Mayura / Sarvam Translate", "Asks questions and labels documents in your language."],
  ["Bulbul", "Reads replies aloud."],
  ["Dictate", "Tidies long spoken notes, such as minutes."],
  ["Document AI", "Reads documents and photos you attach."],
];
type Usage = { connected: boolean; products: { product: string; ok: number; error: number; latency_ms: number | null }[]; recent: SarvamCall[] };

export function SarvamUsage() {
  const { data, error, refetch } = useQuery({ queryKey: ["sarvam"], queryFn: () => api.get<Usage>("/sarvam") });
  const by = new Map(data?.products.map((p) => [p.product, p]));
  return (
    <div className="px-4 py-8 sm:px-8 lg:py-12">
      <PageHead title="Sarvam inside">Each number is a real request made for your account. Nothing is simulated or estimated.</PageHead>
      {error ? <LoadError error={error} retry={() => void refetch()} /> : !data ? <Skeleton rows={8} /> : (
        <>
          {!data.connected && <p role="status" className="mb-6 border-l-4 border-warn pl-4">Sarvam is not connected on this server. Set SARVAM_API_KEY to turn it on.</p>}
          <div className="overflow-x-auto"><table className="w-full min-w-[36rem] text-left">
            <thead className="border-b border-line text-muted"><tr><th className="py-2 font-medium">Product</th><th className="font-medium">What it does here</th><th className="px-3 text-right font-medium">Worked</th><th className="px-3 text-right font-medium">Failed</th><th className="text-right font-medium">Average</th></tr></thead>
            <tbody>{ROLES.map(([name, role]) => { const u = by.get(name); return <tr key={name} className="border-b border-line align-top"><th scope="row" className="py-4 pr-6 text-xl font-bold">{name}</th><td className="py-3 text-muted">{role}</td><td className={`figure px-3 py-4 text-right text-4xl tabular-nums ${u?.ok ? "text-volt" : "text-edge"}`}>{u?.ok ?? 0}</td><td className={`px-3 py-3 text-right tabular-nums ${u?.error ? "text-bad" : ""}`}>{u?.error ?? 0}</td><td className="py-3 text-right whitespace-nowrap tabular-nums">{u?.latency_ms ? `${(u.latency_ms / 1000).toFixed(1)} s` : "–"}</td></tr>; })}</tbody>
          </table></div>
          <h2 className="h2 mt-10 mb-3">Latest requests</h2>
          {data.recent.length === 0 ? <p className="text-muted">None yet. Give SAKSHAM a task and they will appear here.</p> : <ul className="divide-y divide-line border-y border-line">{data.recent.map((c) => <li key={c.id} className="flex flex-wrap items-baseline gap-x-4 py-2"><span className="min-w-52 flex-1">{c.product} <span className="text-muted">{c.purpose}</span><span className="block font-mono text-xs break-all text-muted">{c.model}{c.request_id && `, ${c.request_id}`}</span></span><span className={c.status === "ok" ? "text-volt" : "text-bad"}>{c.status === "ok" ? "Worked" : `Failed${c.http_status ? ` (${c.http_status})` : ""}`}</span><span className="text-sm text-muted">{when(c.created_at)}</span></li>)}</ul>}
        </>
      )}
    </div>
  );
}
