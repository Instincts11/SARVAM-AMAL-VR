"use client";

import { useQuery } from "@tanstack/react-query";
import { SiteFooter, SiteHeader } from "@/components/site";
import { api } from "@/lib/api";

type Operator = { name: string; address: string; grievance_name: string; grievance_email: string; sarvam_retention_days: number | null; notice_version: string };
const useOperator = () => useQuery({ queryKey: ["operator"], queryFn: () => api.get<Operator>("/public/operator"), staleTime: Infinity });

/** Who to write to. Says so plainly when the people running the site have not filled it in. */
export function Contact() {
  const { data: o } = useOperator();
  if (!o) return <p>The contact details could not be loaded yet.</p>;
  return (
    <>
      <p>{o.name ? `This site is run by ${o.name}${o.address ? `, ${o.address}` : ""}.` : "The people who run this site have not published their name yet."}</p>
      <p>{o.grievance_email ? <>For a question, a request or a complaint about your data, write to {o.grievance_name || "the grievance contact"} at <a className="link" href={`mailto:${o.grievance_email}`}>{o.grievance_email}</a>.</> : "They have not published a grievance contact yet. Do not rely on this site for business or for other people’s data until they do."}</p>
    </>
  );
}

export function SarvamKeeps() {
  const { data: o } = useOperator();
  if (!o) return null;
  return <p>{o.sarvam_retention_days === null ? "How long Sarvam keeps it depends on a setting that the owner of this site chooses. This site has not said what it chose. Unless a period is chosen, Sarvam keeps it with no end date." : o.sarvam_retention_days === 0 ? "This site has told Sarvam to keep nothing from its language and speech models after each request." : `This site has told Sarvam to delete it after ${o.sarvam_retention_days} days.`}</p>;
}

export function Legal({ title, lead, version, sections }: { title: string; lead: string; version: string; sections: [string, React.ReactNode][] }) {
  return (
    <>
      <SiteHeader />
      <main id="main" className="wrap max-w-5xl pt-32 pb-24">
        <h1 className="h1">{title}</h1>
        <p className="lead mt-5 max-w-3xl">{lead}</p>
        <p className="mt-3 text-muted">Version {version}</p>
        {sections.map(([name, body]) => (
          <section key={name} className="mt-10 grid gap-x-12 gap-y-3 border-t border-line pt-7 md:grid-cols-[1fr_2fr]">
            <h2 className="h2">{name}</h2>
            <div className="min-w-0 space-y-3 text-soft [&_li]:mt-1.5 [&_ul]:list-disc [&_ul]:pl-5">{body}</div>
          </section>
        ))}
      </main>
      <SiteFooter />
    </>
  );
}
