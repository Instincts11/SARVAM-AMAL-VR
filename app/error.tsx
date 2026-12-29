"use client";

import { Saathi } from "@/components/brand";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <Saathi mood="sorry" className="size-24" />
      <h1 className="h1">This page stopped working</h1>
      <p className="text-muted">Your work is saved on the server.</p>
      <button className="btn btn-main" onClick={reset}>Try again</button>
    </main>
  );
}
