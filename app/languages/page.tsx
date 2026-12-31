import type { Metadata } from "next";
import { ShotTabs } from "@/components/shot-tabs";
import { Closing, SiteFooter, SiteHeader } from "@/components/site";
import { Registers, VoiceWall } from "@/features/site-voices";
import { langTag, TWENTY, VOICED } from "@/lib/languages";
import languagesDashboard from "@/public/shots/languages-dashboard.webp";
import languagesQuestion from "@/public/shots/languages-question.webp";
import languagesTemplates from "@/public/shots/languages-templates.webp";

export const metadata: Metadata = { title: "Languages", description: "SAKSHAM listens, asks, speaks and writes documents in all 22 scheduled languages of India, and English." };

const WAYS = [
  ["Speak", "Saaras writes down what you say and works out which language it was. If it is not sure, you are asked to check the words."],
  ["Read", "Menus, questions, plans and guidance. Sarvam translates the interface the first time a language is used, then remembers it."],
  ["Listen", "Bulbul reads replies aloud in eleven of them, with a voice made for each. You choose the speed."],
  ["Share", "Labels in your PDF and spreadsheet come out in your language, with conjuncts and vowel signs drawn correctly."],
];

export default function Page() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="overflow-x-clip">
        <section className="screen screen-hero"><div className="wrap max-lg:pt-14">
          <div className="mb-14 grid items-end gap-x-12 gap-y-8 lg:mb-7 lg:grid-cols-12"><h1 className="h0 lg:col-span-8">Think in yours.</h1><p className="text-xl text-soft lg:col-span-4">All 22 languages in the Eighth Schedule of the Constitution, and English. Press a letter to hear one.</p></div>
          <VoiceWall />
        </div></section>

        <section className="tone-lime screen"><div className="wrap">
          <div className="mb-10 grid items-end gap-x-12 gap-y-5 lg:mb-6 lg:grid-cols-12"><h2 className="hx lg:col-span-7">It can talk the way you talk</h2>
          <p className="text-lg text-dim lg:col-span-5">Nobody speaks like a form. Choose a style in Settings. Each line below says the same thing: “Here is my plan. Nothing happens until you approve it.”</p></div>
          <Registers />
          <p className="mt-4 text-dim">Written by Mayura. Your style can be changed at any time.</p>
        </div></section>

        <section className="screen"><div className="wrap">
          <div className="grid items-end gap-x-12 gap-y-6 lg:grid-cols-12"><h2 className="hx lg:col-span-7">Twenty is always twenty</h2><p className="text-xl text-dim lg:col-span-5">Write a number in any script and it counts as the same fact. If a translation ever changes a figure, the translation is thrown away.</p></div>
          <ul className="mt-16 grid grid-cols-3 items-baseline gap-x-4 gap-y-8 sm:grid-cols-4 lg:mt-24 lg:flex lg:justify-between">{VOICED.map(([c, , en], i) => <li key={c} className="text-center"><span lang={langTag(c)} className={`block text-[clamp(3.4rem,6.3vw,5.8rem)] leading-[1.15] font-medium tracking-tight ${i ? "" : "text-volt"}`}>{TWENTY[i]}</span><span className="text-dim">{en}</span></li>)}</ul>
        </div></section>

        <section className="tone-chalk screen"><div className="wrap grid items-center gap-x-20 gap-y-16 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-5"><h2 className="hx">A document, not a translation</h2><p className="mt-8 text-xl text-dim">The quotation is built in your language from the start. The title stays “Quotation”, because that is what a customer in Kochi or Kanpur expects to see at the top.</p></div>
          <figure lang="ml" className="settle narrow:-mx-2 narrow:p-3 min-w-0 border border-[#cfd1c3] bg-white p-4 text-obsidian tabular-nums shadow-[0_40px_80px_-50px_rgb(16_17_14/0.6)] sm:p-9 lg:col-span-7" aria-label="A finished quotation with Malayalam labels, for twenty office chairs, total ₹59,000.">
            <p className="text-4xl font-bold tracking-tight">Quotation</p>
            <dl className="mt-7 grid grid-cols-[auto_1fr] gap-x-8 gap-y-2 bg-[#f2f5e1] p-5 narrow:p-3"><dt className="text-[#55584c]">ഉപഭോക്താവ്</dt><dd>രവി ട്രേഡേഴ്സ്</dd><dt className="text-[#55584c]">തിയ്യതി</dt><dd>29/12/2026</dd></dl>
            <table className="mt-6 w-full text-left text-xs max-sm:[&_:is(td,th)]:p-2 sm:text-base"><thead className="bg-obsidian text-chalk"><tr><th className="p-3">ഇനം</th><th className="p-3 text-right">എണ്ണം</th><th className="p-3 text-right">യൂണിറ്റ് വില</th><th className="p-3 text-right">തുക</th></tr></thead><tbody><tr className="border-b border-[#cfd1c3]"><td className="p-3">ഓഫീസ് കസേരകൾ</td><td className="p-3 text-right">20</td><td className="p-3 text-right">₹2,500.00</td><td className="p-3 text-right">₹50,000.00</td></tr></tbody></table>
            <dl className="mt-5 ml-auto grid max-w-sm grid-cols-2 gap-y-2 pr-3 text-right"><dt>ജിഎസ്ടി (18%)</dt><dd>₹9,000.00</dd><dt>ഡെലിവറി</dt><dd>₹0.00</dd><dt className="border-t-2 border-moss pt-2 font-bold">മൊത്തം തുക</dt><dd className="border-t-2 border-moss pt-2 font-bold">₹59,000.00</dd></dl>
          </figure>
        </div></section>

        <section className="tone-coal screen"><ShotTabs title="The whole app changes with you" text="This is SAKSHAM in Malayalam. The translations come from Sarvam, and the names are examples." items={[
          { name: "Home", src: languagesDashboard, alt: "The home screen of the app in Malayalam, with one request waiting for an answer.", note: "One job is waiting for an answer." },
          { name: "A request", src: languagesQuestion, alt: "A Malayalam request for a quotation. SAKSHAM asks in Malayalam for the price of a chair and the GST rate.", note: "A request in Malayalam gets its questions in Malayalam." },
          { name: "Templates", src: languagesTemplates, alt: "The templates page in Malayalam, listing the jobs and the details each one needs.", note: "For days when you would rather not type at all." },
        ]} /></section>

        <section className="screen"><div className="wrap">
          <h2 className="hx">All twenty-three, all the way through</h2>
          <dl className="mt-16 lg:mt-9">{WAYS.map(([k, v]) => <div key={k} className="grid items-baseline gap-x-12 gap-y-3 border-t border-rule py-8 lg:grid-cols-12 lg:items-center lg:py-4"><dt className="hx lg:col-span-6">{k}</dt><dd className="max-w-xl text-xl text-dim lg:col-span-6">{v}</dd></div>)}</dl>
        </div></section>
        <Closing title="Say it your way." text="Type in any of the twenty-three languages, or open the workspace and use the microphone." />
      </main>
      <SiteFooter />
    </>
  );
}
