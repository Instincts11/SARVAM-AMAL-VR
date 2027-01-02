"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { Findings, useConsent } from "@/components/compliance";
import { useToast } from "@/components/providers";
import { Confirm, LoadError, PageHead, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { plural, when } from "@/lib/format";
import { useMe, useT } from "@/lib/hooks";
import type { Finding } from "@/lib/types";

type Report = { checks: Finding[]; held: { name: string; count: number }[]; sent: { product: string; count: number; last: string }[] };

export function CompliancePage() {
  const t = useT();
  const toast = useToast();
  const { data: me } = useMe();
  const { data, error, refetch } = useQuery({ queryKey: ["compliance"], queryFn: () => api.get<Report>("/compliance") });
  const consent = useConsent();
  const [ask, setAsk] = useState(false);
  const open = data?.checks.filter((c) => c.level !== "ok").length ?? 0;
  return (
    <div className="page">
      <PageHead title={t("Privacy and compliance")} action={<Link className="btn btn-quiet" href="/privacy">{t("Privacy notice")}</Link>}>{t("What SAKSHAM holds about you, who has received it, and what still needs your attention.")}</PageHead>
      {error ? <LoadError error={error} retry={() => void refetch()} /> : !data ? <Skeleton rows={6} /> : (
        <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[1.5fr_1fr]">
          <section><h2 className="h2 mb-4">{open ? `${plural(open, "point")} to look at` : t("Nothing needs your attention")}</h2><Findings items={data.checks} />
            <p className="mt-6 border-t border-line pt-4 text-sm text-muted">{t("These are checks for common problems. They are not legal or tax advice.")}</p></section>
          <div className="space-y-12">
            <section><h2 className="h2 mb-3">{t("What is kept here")}</h2><dl className="grid grid-cols-[1fr_auto] border-b border-line">{data.held.map((h) => <div key={h.name} className="col-span-2 grid grid-cols-subgrid border-t border-line py-2"><dt className="text-muted">{t(h.name)}</dt><dd className="tabular-nums">{h.count}</dd></div>)}</dl>
              <div className="mt-4 flex flex-wrap gap-3"><a className="btn btn-quiet" href="/api/me/export" download>{t("Download my data")}</a><Link className="btn btn-quiet" href="/settings#your-data">{t("Delete data")}</Link></div></section>
            <section><h2 className="h2 mb-3">{t("Sent to Sarvam in the last 30 days")}</h2>{data.sent.length === 0 ? <p className="text-muted">{t("Nothing was sent.")}</p> : <ul>{data.sent.map((s) => <li key={s.product} className="flex justify-between gap-4 border-t border-line py-2"><span>{s.product}<span className="block text-sm text-muted">{when(s.last)}</span></span><span className="shrink-0 text-muted tabular-nums">{plural(s.count, "request")}</span></li>)}</ul>}</section>
            {me?.consent.active && <section><h2 className="h2 mb-2">{t("Your agreement")}</h2><p className="mb-4 text-muted">You agreed to version {me.consent.version}{me.consent.at && ` on ${when(me.consent.at)}`}.</p><button className="btn btn-bad" disabled={consent.isPending} onClick={() => setAsk(true)}>{t("Take it back")}</button></section>}
          </div>
        </div>
      )}
      <Confirm open={ask} onClose={() => setAsk(false)} title="Take your agreement back?" body="Work that is running stops, and nothing more is sent to Sarvam. Your files and tasks stay until you delete them. You can agree again at any time." action="Take it back" onConfirm={() => consent.mutate(false, { onSuccess: () => toast("Your agreement was taken back") })} />
    </div>
  );
}
