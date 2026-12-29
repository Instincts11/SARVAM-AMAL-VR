import Link from "next/link";
import { Saathi } from "@/components/brand";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <Saathi mood="sorry" className="size-24" />
      <h1 className="h1">This page is not here</h1>
      <p className="text-muted">The address may be old, or the page may belong to someone else’s account.</p>
      <div className="flex gap-3"><Link href="/dashboard" className="btn btn-main">Go to your home page</Link><Link href="/" className="btn btn-quiet">About SAKSHAM</Link></div>
    </main>
  );
}
