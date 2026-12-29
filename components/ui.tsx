"use client";

import { useEffect, useRef } from "react";
import type { Status } from "@/lib/types";
import { GUIDES } from "@/lib/content";
import { useT } from "@/lib/hooks";
import { Saathi } from "./brand";

const STATUS: Record<Status, [string, string]> = {
  understanding: ["Understanding", "text-volt"], needs_clarification: ["Needs your answer", "text-warn"],
  awaiting_approval: ["Ready for approval", "text-warn"], executing: ["Working", "text-volt"],
  verifying: ["Checking", "text-soft"], completed: ["Finished", "text-volt"], failed: ["Failed", "text-bad"],
  cancelled: ["Cancelled", "text-muted"],
};
export const isBusy = (s: Status) => s === "understanding" || s === "executing" || s === "verifying";

export function StatusText({ status }: { status: Status }) {
  const t = useT();
  const [label, colour] = STATUS[status];
  return (
    <span className={`inline-flex items-center gap-2 font-medium whitespace-nowrap ${colour}`}>
      <span className={`size-2 rounded-full bg-current ${isBusy(status) ? "animate-pulse" : ""}`} />
      {t(label)}
    </span>
  );
}

export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className="space-y-3">
      {Array.from({ length: rows }, (_, i) => <div key={i} className="skeleton h-14" />)}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="panel flex flex-col items-start gap-x-8 gap-y-5 p-6 sm:flex-row sm:items-center sm:p-8">
      <Saathi className="size-20 shrink-0" />
      <div className="space-y-3"><p className="text-xl font-semibold tracking-tight">{title}</p>{children}</div>
    </div>
  );
}

export function LoadError({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <div role="alert" className="panel flex flex-wrap items-center gap-4 p-4">
      <Saathi mood="sorry" className="size-14" />
      <p className="min-w-48 flex-1">{error.message}</p>
      <button className="btn btn-quiet" onClick={retry}>Try again</button>
    </div>
  );
}

export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (open && !d?.open) d?.showModal();
    if (!open && d?.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} aria-label={title}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-xl border border-line bg-card p-6 text-chalk backdrop:bg-black/70">
      {open && <><h2 className="mb-4 text-2xl font-semibold">{title}</h2>{children}</>}
    </dialog>
  );
}

export function Confirm({ open, onClose, title, body, action, onConfirm }: {
  open: boolean; onClose: () => void; title: string; body: string; action: string; onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <p className="mb-6 text-muted">{body}</p>
      <div className="flex flex-wrap justify-end gap-3">
        <button className="btn btn-quiet" onClick={onClose}>Keep it</button>
        <button className="btn btn-bad" onClick={() => { onConfirm(); onClose(); }}>{action}</button>
      </div>
    </Dialog>
  );
}

export function PageHead({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <header className="mb-10 flex flex-wrap items-end justify-between gap-x-8 gap-y-5 border-b border-line pb-8">
      <div className="max-w-2xl"><h1 className="h1">{title}</h1>{children && <p className="mt-3 text-lg text-muted">{children}</p>}</div>
      {action}
    </header>
  );
}

/** The short guide at the foot of a page. */
export function Guide({ page }: { page: keyof typeof GUIDES }) {
  const t = useT();
  const { title, items } = GUIDES[page];
  return (
    <section className="mt-20 border-t border-line pt-10">
      <h2 className="text-2xl font-semibold tracking-tight">{t(title)}</h2>
      <dl className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2 xl:grid-cols-4">{items.map(([k, v]) => <div key={k}><dt className="h3">{t(k)}</dt><dd className="mt-1.5 text-muted">{t(v)}</dd></div>)}</dl>
    </section>
  );
}
