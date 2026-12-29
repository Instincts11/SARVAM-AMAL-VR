import type { Metadata } from "next";
import { ShotTabs } from "@/components/shot-tabs";
import { Closing, SiteFooter, SiteHeader } from "@/components/site";
import { ApproveDemo } from "@/features/site-approve";
import { FAQ, TRUST } from "@/lib/content";
import trustActivity from "@/public/shots/trust-activity.webp";
import trustChecks from "@/public/shots/trust-checks.webp";
import trustData from "@/public/shots/trust-data.webp";

export const metadata: Metadata = { title: "Trust", description: "What SAKSHAM keeps, what it sends to Sarvam, and what it can never do." };

/** `far` is how many stops the data travels: 2 is SAKSHAM, 3 is Sarvam. `kept` is whether SAKSHAM stores it. */
const DATA = [
  { what: "Your voice", far: 3, kept: false, why: "To be written down", stays: "Not kept. Only the text is saved." },
  { what: "Your requests and answers", far: 3, kept: true, why: "To understand, draft and translate", stays: "Until you delete the conversation, or for the time you choose in Settings. The record of a task keeps your original request until you delete your account." },
  { what: "Documents you attach", far: 3, kept: false, why: "To be read by Document AI", stays: "The original is not kept. The text stays until you delete it." },
  { what: "Your work and what you do", far: 3, kept: true, why: "As background for your request", stays: "Until you change it or delete your account." },
  { what: "Your name or business name", far: 3, kept: true, why: "When a draft needs a sender", stays: "Until you change it or delete your account." },
  { what: "Files SAKSHAM makes", far: 2, kept: true, why: "", stays: "Until you delete your account." },
  { what: "Questions you send us", far: 2, kept: true, why: "", stays: "90 days, with the email address you gave. Used only to answer you." },
  { what: "Email and password", far: 2, kept: true, why: "", stays: "Until you delete your account. The password is stored only as an Argon2 hash." },
];
const LIMITS = [
  ["It is not an expert.", "SAKSHAM does not give tax, legal, medical or farming advice. GST uses one rate for the whole quotation, and you choose it."],
  ["Lesson plans need a teacher.", "Subject knowledge comes from the model. A second model reviews it, but you should read it before class."],
  ["Reminders stay inside the app.", "There is no SMS, email or WhatsApp delivery."],
  ["Recordings are short.", "One recording lasts up to 28 seconds. You can add as many as you need."],
  ["It knows ten jobs.", "If you ask for something else, it says so and does not pretend."],
];

export default function Page() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="overflow-x-clip">
        <section className="screen"><div className="wrap grid items-center gap-x-14 gap-y-12 max-lg:pt-14 lg:grid-cols-12">
          <div className="lg:col-span-5"><h1 className="h0 lg:text-[5.4rem]">Nothing happens until you say yes.</h1>
          <p className="mt-8 max-w-2xl text-xl text-soft">Control is not a setting here. It is how the product is built. Press Approve and watch what changes, and what does not.</p></div>
          <div className="lg:col-span-7"><ApproveDemo /></div>
        </div></section>

        <section className="tone-chalk screen"><div className="wrap">
          <h2 className="hx">Six promises, and how each is kept</h2>
          <dl className="mt-16 grid gap-x-10 gap-y-12 lg:mt-9 lg:grid-cols-3 lg:gap-y-7">{TRUST.map((x) => <div key={x.title} className="border-t-2 border-obsidian pt-4"><dt className="text-2xl font-semibold tracking-tight">{x.title}</dt><dd className="mt-2.5 text-lg leading-snug">{x.text}</dd><dd className="mt-2.5 leading-snug text-dim">{x.more}</dd></div>)}</dl>
        </div></section>

        <section className="tone-coal screen"><ShotTabs title="See it for yourself" text="Screens from the running app, after real requests. The names are examples." items={[
          { name: "Checks", src: trustChecks, alt: "The record of a study plan. Nine of nine checks passed, and an amber note from Sarvam Prism advises reading the plan carefully.", note: "All nine passed, and Sarvam Prism still had doubts, so SAKSHAM says so instead of hiding it." },
          { name: "Activity", src: trustActivity, alt: "The activity page with counts of tasks, files and automation runs, and a dated list of what happened.", note: "What happened, and when." },
          { name: "Deletion", src: trustData, alt: "Settings, showing the choice of when to delete old conversations and buttons to delete all conversations or the account.", note: "Deleting everything takes one button, in Settings." },
        ]} /></section>

        <section id="data" className="screen"><div className="wrap">
          <div className="mb-14 grid items-end gap-x-12 gap-y-5 lg:mb-5 lg:grid-cols-12"><h2 className="hx lg:col-span-7 lg:text-[3.6rem]">How far your data travels</h2>
          <p className="text-xl text-dim lg:col-span-5 lg:text-base">Sarvam is the only outside service that receives your content. SAKSHAM does not train a model with it. A filled circle means it is stored there by SAKSHAM. A ring means it passes through.</p></div>
          <div aria-hidden className="mb-2 hidden grid-cols-12 gap-x-12 text-dim lg:grid"><span className="col-span-5 col-start-4 flex justify-between"><span>You</span><span>SAKSHAM</span><span>Sarvam</span></span><span className="col-span-4">How long it stays</span></div>
          <ul className="border-b border-rule">{DATA.map((d) => (
            <li key={d.what} className="grid items-center gap-x-12 gap-y-4 border-t border-rule py-8 lg:grid-cols-12 lg:py-1.5">
              <h3 className="text-2xl lg:text-xl font-semibold tracking-tight lg:col-span-3">{d.what}</h3>
              <div className="lg:col-span-5"><div aria-hidden className="relative flex h-6 items-center justify-between"><span className="absolute inset-x-3 h-px bg-line" /><span className="absolute left-3 h-[3px] bg-volt" style={{ width: d.far === 3 ? "calc(100% - 1.5rem)" : "calc(50% - 0.75rem)" }} />
                <span className="relative size-6 rounded-full bg-volt" /><span className={`relative size-6 rounded-full border-[3px] border-volt ${d.kept ? "bg-volt" : "bg-obsidian"}`} /><span className={`relative size-6 rounded-full border-[3px] bg-obsidian ${d.far === 3 ? "border-volt" : "border-line"}`} /></div>
                <p className="mt-3 text-dim lg:mt-1 lg:text-sm">{d.far === 3 ? <><span className="lg:sr-only">Goes to Sarvam. </span>{d.why}.</> : "Never leaves SAKSHAM."}</p></div>
              <p className="text-lg text-soft lg:col-span-4 lg:text-sm">{d.stays}</p>
            </li>
          ))}</ul>
        </div></section>

        <section id="limits" className="tone-stone screen"><div className="wrap">
          <h2 className="hx">What it cannot do</h2><p className="mt-4 max-w-xl text-xl text-dim">Better to read this here than to find out at a bad moment.</p>
          <dl className="mt-16 border-b border-rule lg:mt-9">{LIMITS.map(([k, v]) => <div key={k} className="grid items-baseline gap-x-12 gap-y-3 border-t border-rule py-8 lg:grid-cols-12 lg:py-5"><dt className="hy lg:col-span-7">{k}</dt><dd className="text-lg text-dim lg:col-span-5">{v}</dd></div>)}</dl>
        </div></section>
        <section id="questions" className="tone-coal screen"><div className="wrap grid gap-x-12 gap-y-14 lg:grid-cols-12">
          <h2 className="hx lg:col-span-5">Good questions</h2>
          <div className="border-b border-rule lg:col-span-7">{FAQ.map(([q, a]) => (
            <details key={q} name="faq" className="group border-t border-rule"><summary className="flex list-none items-center justify-between gap-6 py-6 text-xl font-semibold tracking-tight lg:py-3.5 [&::-webkit-details-marker]:hidden">{q}<span aria-hidden className="text-4xl leading-none font-normal text-dim transition-transform duration-300 group-open:rotate-45 group-open:text-hi">+</span></summary><p className="max-w-2xl pb-8 text-lg text-dim lg:pb-5">{a}</p></details>
          ))}</div>
        </div></section>
        <Closing title="Try it without your email." text="Guest mode needs nothing from you. Guest work is removed after 14 days." />
      </main>
      <SiteFooter />
    </>
  );
}
