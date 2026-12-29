import type { Metadata } from "next";
import { Shot } from "@/components/shot";
import { Closing, SiteFooter, SiteHeader } from "@/components/site";
import { Registers, VoiceWall } from "@/features/site-voices";
import { LANGUAGES, langTag, TWENTY } from "@/lib/languages";
import languagesDashboard from "@/public/shots/languages-dashboard.webp";
import languagesQuestion from "@/public/shots/languages-question.webp";
import languagesTemplates from "@/public/shots/languages-templates.webp";

export const metadata: Metadata = { title: "Languages", description: "SAKSHAM listens, asks, speaks and writes documents in eleven Indian languages. Hear each one." };

const WAYS = [
  ["Speak", "Saaras writes down what you say and works out which language it was. If it is not sure, you are asked to check the words."],
  ["Read", "Menus, questions, plans and guidance. Sarvam translates the interface the first time a language is used, then remembers it."],
  ["Listen", "Bulbul reads replies aloud, with a voice made for each language. You choose the speed."],
  ["Share", "Labels in your PDF and spreadsheet come out in your language, with conjuncts and vowel signs drawn correctly."],
];

export default function Page() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="overflow-x-clip">
        <section className="wrap pt-36 pb-16 sm:pt-44">
          <div className="mb-14 grid items-end gap-x-12 gap-y-8 lg:mb-20 lg:grid-cols-12"><h1 className="h0 lg:col-span-8">Think in yours.</h1><p className="text-xl text-soft lg:col-span-4">Paperwork is hard enough without translating it in your head. Press a letter to hear its language.</p></div>
          <VoiceWall />
        </section>

        <section className="tone-lime"><div className="wrap band">
          <h2 className="hx max-w-[13ch]">It can talk the way you talk</h2>
          <p className="mt-6 mb-12 max-w-xl text-xl text-dim">Nobody speaks like a form. Choose a style in Settings. Each line below says the same thing: “Here is my plan. Nothing happens until you approve it.”</p>
          <Registers />
          <p className="mt-6 text-dim">Written by Mayura. Your style can be changed at any time.</p>
        </div></section>

        <section><div className="wrap band">
          <div className="grid items-end gap-x-12 gap-y-6 lg:grid-cols-12"><h2 className="hx lg:col-span-7">Twenty is always twenty</h2><p className="text-xl text-dim lg:col-span-5">Write a number in any script and it counts as the same fact. If a translation ever changes a figure, the translation is thrown away.</p></div>
          <ul className="mt-16 grid grid-cols-3 items-baseline gap-x-4 gap-y-8 sm:grid-cols-4 lg:mt-24 lg:flex lg:justify-between">{LANGUAGES.map(([c, , en], i) => <li key={c} className="text-center"><span lang={langTag(c)} className={`block text-[clamp(3.4rem,6.3vw,6.6rem)] leading-[1.15] font-medium tracking-tight ${i ? "" : "text-volt"}`}>{TWENTY[i]}</span><span className="text-dim">{en}</span></li>)}</ul>
        </div></section>

        <section className="tone-chalk"><div className="wrap band grid items-center gap-x-20 gap-y-16 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-5"><h2 className="hx">A document, not a translation</h2><p className="mt-8 text-xl text-dim">The quotation is built in your language from the start. The title stays “Quotation”, because that is what a customer in Kochi or Kanpur expects to see at the top.</p></div>
          <figure lang="ml" className="settle min-w-0 border border-[#cfd1c3] bg-white p-4 text-obsidian tabular-nums shadow-[0_40px_80px_-50px_rgb(16_17_14/0.6)] sm:p-12 lg:col-span-7" aria-label="A finished quotation with Malayalam labels, for twenty office chairs, total ₹59,000.">
            <p className="text-4xl font-bold tracking-tight">Quotation</p>
            <dl className="mt-7 grid grid-cols-[auto_1fr] gap-x-8 gap-y-2 bg-[#f2f5e1] p-5"><dt className="text-[#55584c]">ഉപഭോക്താവ്</dt><dd>രവി ട്രേഡേഴ്സ്</dd><dt className="text-[#55584c]">തിയ്യതി</dt><dd>29/12/2026</dd></dl>
            <table className="mt-6 w-full text-left text-xs max-sm:[&_:is(td,th)]:p-2 sm:text-base"><thead className="bg-obsidian text-chalk"><tr><th className="p-3">ഇനം</th><th className="p-3 text-right">എണ്ണം</th><th className="p-3 text-right">യൂണിറ്റ് വില</th><th className="p-3 text-right">തുക</th></tr></thead><tbody><tr className="border-b border-[#cfd1c3]"><td className="p-3">ഓഫീസ് കസേരകൾ</td><td className="p-3 text-right">20</td><td className="p-3 text-right">₹2,500.00</td><td className="p-3 text-right">₹50,000.00</td></tr></tbody></table>
            <dl className="mt-5 ml-auto grid max-w-sm grid-cols-2 gap-y-2 pr-3 text-right"><dt>ജിഎസ്ടി (18%)</dt><dd>₹9,000.00</dd><dt>ഡെലിവറി</dt><dd>₹0.00</dd><dt className="border-t-2 border-moss pt-2 font-bold">മൊത്തം തുക</dt><dd className="border-t-2 border-moss pt-2 font-bold">₹59,000.00</dd></dl>
          </figure>
        </div></section>

        <section className="tone-coal"><div className="wrap band">
          <h2 className="hx max-w-[13ch]">The whole app changes with you</h2>
          <p className="mt-6 mb-14 max-w-xl text-xl text-dim lg:mb-20">This is SAKSHAM in Malayalam. The translations come from Sarvam, and the names are examples.</p>
          <Shot src={languagesDashboard} alt="The home screen of the app in Malayalam, with one request waiting for an answer." note="Home, with one job waiting for an answer." />
          <div className="mt-16 grid gap-x-10 gap-y-14 lg:mt-20 lg:grid-cols-2">
            <Shot half src={languagesQuestion} alt="A Malayalam request for a quotation. SAKSHAM asks in Malayalam for the price of a chair and the GST rate." note="A request in Malayalam gets its questions in Malayalam." />
            <Shot half src={languagesTemplates} alt="The templates page in Malayalam, listing the jobs and the details each one needs." note="Templates, for days when you would rather not type at all." />
          </div>
        </div></section>

        <section><div className="wrap band">
          <h2 className="hx max-w-[13ch]">All eleven, all the way through</h2>
          <dl className="mt-16 lg:mt-24">{WAYS.map(([k, v]) => <div key={k} className="settle grid items-baseline gap-x-12 gap-y-3 border-t border-rule py-8 lg:grid-cols-12 lg:py-10"><dt className="hx lg:col-span-6">{k}</dt><dd className="max-w-xl text-xl text-dim lg:col-span-6">{v}</dd></div>)}</dl>
        </div></section>
        <Closing title="Say it your way." text="Type in any of the eleven languages, or open the workspace and use the microphone." />
      </main>
      <SiteFooter />
    </>
  );
}
