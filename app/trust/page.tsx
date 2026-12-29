import type { Metadata } from "next";
import { Closing, PageHero, SiteFooter, SiteHeader, Split } from "@/components/site";
import { TRUST } from "@/lib/content";

export const metadata: Metadata = { title: "Trust", description: "What SAKSHAM keeps, what it sends to Sarvam, and what it can never do." };

const DATA = [
  ["Your voice", "To Sarvam, to be written down", "Not kept. Only the text is saved."],
  ["Your requests and answers", "To Sarvam, to understand, draft and translate", "Until you delete the conversation, or for the time you choose in Settings. The record of a task keeps your original request until you delete your account."],
  ["Documents you attach", "To Sarvam Document AI, to be read", "The original is not kept. The text stays until you delete it."],
  ["Files SAKSHAM makes", "Nowhere", "Until you delete your account"],
  ["Your work and what you do", "To Sarvam, as background for your request", "Until you change it or delete your account"],
  ["Your business name, or your name", "To Sarvam, when a draft needs a sender", "Until you change it or delete your account"],
  ["Email and password", "Nowhere", "The password is stored only as an Argon2 hash"],
];
const LIMITS = [
  ["It is not an expert", "SAKSHAM does not give tax, legal, medical or farming advice. GST uses one rate for the whole quotation, and you choose it."],
  ["Lesson plans need a teacher", "Subject knowledge comes from the model. A second model reviews it, but you should read it before class."],
  ["Reminders stay inside the app", "There is no SMS, email or WhatsApp delivery."],
  ["Recordings are short", "One recording lasts up to 28 seconds. You can add as many as you need."],
  ["It knows ten jobs", "If you ask for something else, it says so and does not pretend."],
];

export default function Page() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="overflow-x-clip">
        <PageHero title="Control is not a setting"><p>It is how the product is built. This page explains what SAKSHAM can do, what it cannot do, and what happens to everything you give it.</p></PageHero>
        <section className="border-t border-line bg-coal"><div className="wrap band">
          <h2 className="hx mb-14 max-w-3xl">Six promises, and how each is kept</h2>
          <dl className="border-b border-line">{TRUST.map((x) => <div key={x.title} className="settle grid gap-x-12 gap-y-3 border-t border-line py-8 lg:grid-cols-12"><dt className="text-2xl font-semibold tracking-tight lg:col-span-4">{x.title}</dt><dd className="text-lg text-soft lg:col-span-4">{x.text}</dd><dd className="text-muted lg:col-span-4">{x.more}</dd></div>)}</dl>
        </div></section>
        <section id="data" className="scroll-mt-16 border-t border-line"><div className="wrap band">
          <div className="mb-12 grid gap-x-12 gap-y-6 lg:grid-cols-12"><h2 className="hx lg:col-span-7">What is sent, and what is kept</h2><p className="lead lg:col-span-5 lg:self-end">Sarvam is the only outside service that receives your content. SAKSHAM does not train a model with it.</p></div>
          <table className="compare"><thead className="text-muted"><tr>{["What", "Where it goes", "How long it stays"].map((h) => <th key={h} className="font-medium">{h}</th>)}</tr></thead><tbody>{DATA.map(([a, b, c]) => <tr key={a}><th scope="row" className="w-1/4 text-lg font-semibold">{a}</th><td className="text-soft">{b}</td><td className="text-muted">{c}</td></tr>)}</tbody></table>
        </div></section>
        <Split id="limits" className="border-t border-line" title="Known limits" intro="Better to read these here than to find out at a bad moment.">
          <dl className="border-b border-line">{LIMITS.map(([k, v]) => <div key={k} className="border-t border-line py-6"><dt className="text-xl font-semibold tracking-tight">{k}</dt><dd className="mt-2 max-w-xl text-muted">{v}</dd></div>)}</dl>
        </Split>
        <Closing title="Try it without giving your email" text="Guest mode needs nothing from you. Guest work is removed after 14 days." />
      </main>
      <SiteFooter />
    </>
  );
}
