"use client";

import { ArrowRight, ArrowUp, ChevronDown, Globe, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PEOPLE, slug, SOLUTIONS, startWith } from "@/lib/content";
import { langTag, VOICED } from "@/lib/languages";
import { Logo } from "./brand";

const LINKS = [["/#product", "Product"], ["/use-cases", "Use cases"], ["/how-it-works", "How it works"], ["/languages", "Languages"], ["/trust", "Trust"]] as const;
const MENUS: [string, [string, string][]][] = [
  ["Use cases", [["/use-cases", "All use cases"], ...PEOPLE.map((p): [string, string] => [`/use-cases#${slug(p.who)}`, p.who])]],
  ["Solutions", SOLUTIONS.map((s): [string, string] => [s.href, s.name])],
  ["Resources", [["/how-it-works", "How it works"], ["/languages", "Languages"], ["/trust", "Trust"], ["/trust#questions", "Questions and answers"], ["/templates", "Templates"]]],
];

function Drop({ label, items }: { label: string; items: [string, string][] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative" onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)} onPointerLeave={(e) => e.pointerType === "mouse" && setOpen(false)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)} onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <button aria-expanded={open} onClick={(e) => setOpen(e.detail ? true : !open)} className="flex min-h-11 items-center gap-1.5 font-medium text-soft transition-colors hover:text-chalk aria-expanded:text-chalk">{label}<ChevronDown aria-hidden className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} /></button>
      {open && <div className="absolute top-full -left-4 pt-1"><ul className="w-64 rounded-xl border border-volt/35 bg-coal p-2 shadow-[0_24px_60px_-20px_#000]">{items.map(([href, name]) => <li key={name}><Link href={href} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2.5 text-soft transition-colors hover:bg-lift hover:text-volt">{name}</Link></li>)}</ul></div>}
    </div>
  );
}

/** Steps out of the way while you read down, and returns the moment you scroll up. */
export function SiteHeader() {
  const path = usePathname();
  const [{ solid, hidden }, setBar] = useState({ solid: false, hidden: false });
  const [open, setOpen] = useState(false);
  const last = useRef(0);
  useEffect(() => {
    const on = () => {
      const y = window.scrollY;
      if (Math.abs(y - last.current) < 6 && y > 24) return;
      setBar({ solid: y > 24, hidden: y > 480 && y > last.current });
      last.current = y;
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", esc);
    return () => { document.body.style.overflow = ""; window.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <>
      <a href="#main" className="sr-only bg-volt p-3 text-obsidian focus:not-sr-only focus:fixed focus:z-[60]">Skip to content</a>
      <header className={`fixed inset-x-0 top-0 z-50 text-chalk transition duration-300 focus-within:translate-y-0 ${hidden && !open ? "-translate-y-full" : ""} ${solid || open ? "bg-obsidian" : ""}`}>
        <div className="wrap flex h-[4.5rem] items-center gap-10 narrow:gap-2 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:gap-6">
          <Link href="/" aria-label="SAKSHAM home" className="flex lg:justify-self-start" onClick={() => setOpen(false)}><Logo /></Link>
          <nav aria-label="Main" className="hidden items-center gap-8 lg:flex">
            <Link href="/#product" className="font-medium text-soft transition-colors hover:text-chalk">Product</Link>
            {MENUS.map(([label, items]) => <Drop key={label} label={label} items={items} />)}
          </nav>
          <div className="ml-auto flex items-center gap-1 sm:gap-3">
            <Link href="/languages" className="btn hidden rounded-full border border-line px-4 text-soft hover:border-edge hover:text-chalk min-[85rem]:inline-flex"><Globe aria-hidden className="size-[1.1rem]" />23 languages</Link>
            <Link href="/sign-in" className="btn hidden border border-volt/50 px-4 hover:bg-lift sm:inline-flex">Sign in</Link>
            <Link href="/workspace" className="btn btn-main whitespace-nowrap max-[22rem]:px-3 max-[22rem]:text-sm">Get started<span className="-ml-1 hidden sm:inline">free</span><ArrowRight aria-hidden className="hidden size-4 sm:block" /></Link>
            <button className="icon-btn -mr-2 text-chalk lg:hidden" aria-expanded={open} aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
          </div>
        </div>
        {open && (
          <nav aria-label="Menu" className="wrap flex h-[calc(100dvh-4.5rem)] flex-col justify-center overflow-y-auto pb-16 lg:hidden">
            {[...LINKS, ["/sign-in", "Sign in"] as const].map(([href, label], i) => <Link key={href} href={href} onClick={() => setOpen(false)} style={{ animationDelay: `${i * 40}ms` }} aria-current={path === href ? "page" : undefined} className="rise display py-2.5 text-4xl sm:text-5xl aria-[current]:text-volt">{label}</Link>)}
          </nav>
        )}
      </header>
    </>
  );
}

const EXAMPLES = ["A quotation for a customer", "A study plan for my exams", "Minutes from my meeting notes", "A reminder to call the supplier"];

/** The end of every page is the start of the product: write it here and it opens in the workspace. */
export function Closing({ title, text }: { title: string; text: string }) {
  const router = useRouter();
  const [ask, setAsk] = useState("");
  const box = useRef<HTMLInputElement>(null);
  return (
    <section className="tone-lime screen screen-end">
      <div className="wrap">
        <h2 className="h0 max-lg:max-w-[11ch] lg:text-[5.5rem]">{title}</h2>
        <form className="mt-14 lg:mt-5" onSubmit={(e) => { e.preventDefault(); router.push(ask.trim() ? startWith(ask.trim()) : "/workspace"); }}>
          <div className="flex items-center gap-4 border-b-[3px] border-obsidian pb-4 focus-within:border-b-[5px] focus-within:pb-3.5">
            <input ref={box} value={ask} onChange={(e) => setAsk(e.target.value)} aria-label="What do you need to get done?" placeholder="Write it here" maxLength={500} className="hy min-w-0 flex-1 bg-transparent !leading-[1.4] outline-none placeholder:text-obsidian/60" />
            <button aria-label="Start this task" className="grid size-14 shrink-0 place-items-center rounded-full bg-obsidian text-volt transition-transform hover:-translate-y-1 active:translate-y-0 sm:size-16"><ArrowUp className="size-6 sm:size-8" /></button>
          </div>
          <div className="mt-6 flex flex-wrap items-start justify-between gap-x-12 gap-y-6">
            <ul className="flex flex-wrap gap-2">{EXAMPLES.map((x) => <li key={x}><button type="button" onClick={() => { setAsk(x); box.current?.focus(); }} className="min-h-11 rounded-full border border-obsidian/40 px-4 font-medium transition-colors hover:bg-obsidian hover:text-volt">{x}</button></li>)}</ul>
            <p className="max-w-sm text-dim lg:max-w-xs">{text}</p>
          </div>
        </form>
      </div>
    </section>
  );
}

const COLUMNS = [
  ["Product", [["/how-it-works", "How it works"], ["/use-cases", "Use cases"], ["/#jobs", "What it can do"], ["/languages", "Languages"]]],
  ["Trust", [["/trust", "You approve first"], ["/trust#data", "Where your data goes"], ["/trust#limits", "What it cannot do"], ["/trust#questions", "Questions"]]],
  ["Start", [["/workspace", "Open the workspace"], ["/templates", "Templates"], ["/sign-in", "Sign in"], ["/sign-in?mode=register", "Create an account"]]],
] as const;

export function SiteFooter() {
  return (
    <footer className="site-footer wrap grid grid-cols-3 gap-x-4 gap-y-10 pt-14 pb-10 sm:gap-x-12 sm:gap-y-14 sm:pt-20 lg:grid-cols-[1.75fr_1fr_1.15fr_1.15fr_2.1fr] lg:content-between lg:gap-y-0 lg:pt-14 lg:pb-7">
      <div className="col-span-3 lg:col-span-1"><Logo /><p className="mt-5 max-w-xs text-lg text-muted">Saksham (<span lang="hi">सक्षम</span>) is Hindi for capable.</p></div>
      {COLUMNS.map(([title, links]) => (
        <nav key={title} aria-label={title} className="min-w-0 max-sm:text-[0.94rem] max-sm:leading-snug"><p className="font-semibold">{title}</p><ul className="mt-3 lg:mt-2.5">{links.map(([href, label]) => <li key={href}><Link href={href} className="inline-block py-1.5 text-muted lg:py-[0.45rem] transition-colors hover:text-volt">{label}</Link></li>)}</ul></nav>
      ))}
      <section aria-label="Languages it speaks" className="col-span-3 lg:col-span-1"><p className="font-semibold">Speaks your language</p>
        <ul className="mt-3 grid grid-cols-3 gap-x-4 lg:mt-2.5">{VOICED.map(([code, name]) => <li key={code} lang={langTag(code)} className="py-1.5 whitespace-nowrap text-muted lg:py-[0.45rem]">{name}</li>)}
          <li><Link href="/languages" className="group inline-flex items-center gap-1.5 py-1.5 font-semibold whitespace-nowrap text-volt lg:py-[0.45rem]">And 12 more<ArrowRight aria-hidden className="size-4 max-[24rem]:hidden transition-transform group-hover:translate-x-1" /></Link></li></ul></section>
      <p className="col-span-3 flex flex-wrap gap-x-6 text-sm text-muted lg:col-span-5"><span>Built with Sarvam AI for the Year-End Hackathon 2026.</span><Link href="/privacy" className="hover:text-volt">Privacy notice</Link><Link href="/terms" className="hover:text-volt">Terms of use</Link></p>
    </footer>
  );
}
