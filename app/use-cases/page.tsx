import type { Metadata } from "next";
import Link from "next/link";
import { Closing, PageHero, SiteFooter, SiteHeader } from "@/components/site";
import { jobOf, PEOPLE } from "@/lib/content";

export const metadata: Metadata = { title: "Use cases", description: "How shopkeepers, students, teachers, farmers and freelancers can use SAKSHAM." };
const slug = (s: string) => s.toLowerCase().replaceAll(" ", "-");

export default function Page() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="overflow-x-clip">
        <PageHero title="Real work, for real people"><p>You should not need to learn a new tool to get a quotation out of the door. These are the people SAKSHAM was designed around, and the jobs it can finish for them.</p></PageHero>
        <nav aria-label="People" className="border-y border-line"><ul className="wrap flex flex-wrap gap-x-8 gap-y-1 py-4">{PEOPLE.map((p) => <li key={p.who}><a href={`#${slug(p.who)}`} className="inline-block py-2 text-muted transition-colors hover:text-volt">{p.who}</a></li>)}</ul></nav>
        {PEOPLE.map((p) => (
          <section key={p.who} id={slug(p.who)} className="scroll-mt-16 border-b border-line even:bg-coal">
            <div className="wrap grid gap-x-12 gap-y-10 py-20 lg:grid-cols-12 lg:py-28">
              <div className="lg:col-span-5"><p className="text-lg font-semibold text-volt">{p.who}</p><h2 className="hx mt-3">{p.title}</h2></div>
              <div className="lg:col-span-7">
                <p className="lead">{p.story}</p>
                <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-card p-5"><p className="text-lg font-semibold">“{p.ask}”</p><Link href={`/workspace?q=${encodeURIComponent(p.ask)}`} className="btn btn-main" aria-label={`Try: ${p.ask}`}>Try this</Link></div>
                <ul className="mt-8 grid gap-x-8 gap-y-8 sm:grid-cols-3">{p.jobs.map((k) => { const j = jobOf(k)!; return <li key={k} className="border-t border-line pt-4"><h3 className="h3">{j.name}</h3><ul className="mt-2 space-y-1.5 text-sm text-muted">{j.get.map((g) => <li key={g}>{g}</li>)}</ul></li>; })}</ul>
              </div>
            </div>
          </section>
        ))}
        <Closing title="Your work is not on the list?" text="Describe it anyway. If it is a job SAKSHAM can do, it will ask you what it needs. If not, it will say so." />
      </main>
      <SiteFooter />
    </>
  );
}
