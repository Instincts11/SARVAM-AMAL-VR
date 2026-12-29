"use client";

import { ArrowUp, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { startWith } from "@/lib/content";
import { Logo } from "./brand";

const LINKS = [["/how-it-works", "How it works"], ["/use-cases", "Use cases"], ["/languages", "Languages"], ["/trust", "Trust"]] as const;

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
        <div className="wrap flex h-[4.5rem] items-center gap-10">
          <Link href="/" aria-label="SAKSHAM home" className="flex" onClick={() => setOpen(false)}><Logo /></Link>
          <nav aria-label="Main" className="hidden gap-7 lg:flex">
            {LINKS.map(([href, label]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className="py-2 font-medium text-muted transition-colors hover:text-chalk aria-[current]:text-volt">{label}</Link>)}
          </nav>
          <div className="ml-auto flex items-center gap-1 sm:gap-3">
            <Link href="/sign-in" className="btn hidden px-3 text-muted hover:text-chalk sm:inline-flex">Sign in</Link>
            <Link href="/workspace" className="btn btn-main">Get started</Link>
            <button className="icon-btn -mr-2 text-chalk lg:hidden" aria-expanded={open} aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
          </div>
        </div>
        {open && (
          <nav aria-label="Menu" className="wrap flex h-[calc(100dvh-4.5rem)] flex-col justify-center overflow-y-auto pb-16 lg:hidden">
            {[...LINKS, ["/sign-in", "Sign in"] as const].map(([href, label], i) => <Link key={href} href={href} onClick={() => setOpen(false)} style={{ animationDelay: `${i * 40}ms` }} aria-current={path === href ? "page" : undefined} className="rise display py-3 text-5xl aria-[current]:text-volt">{label}</Link>)}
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
    <section className="tone-lime">
      <div className="wrap band">
        <h2 className="h0 max-w-[11ch]">{title}</h2>
        <form className="mt-14 lg:mt-20" onSubmit={(e) => { e.preventDefault(); router.push(ask.trim() ? startWith(ask.trim()) : "/workspace"); }}>
          <div className="flex items-center gap-4 border-b-[3px] border-obsidian pb-4 focus-within:border-b-[5px] focus-within:pb-3.5">
            <input ref={box} value={ask} onChange={(e) => setAsk(e.target.value)} aria-label="What do you need to get done?" placeholder="Write it here" maxLength={500} className="hy min-w-0 flex-1 bg-transparent !leading-[1.4] outline-none placeholder:text-obsidian/60" />
            <button aria-label="Start this task" className="grid size-14 shrink-0 place-items-center rounded-full bg-obsidian text-volt transition-transform hover:-translate-y-1 active:translate-y-0 sm:size-20"><ArrowUp className="size-6 sm:size-9" /></button>
          </div>
          <div className="mt-6 flex flex-wrap items-start justify-between gap-x-12 gap-y-6">
            <ul className="flex flex-wrap gap-2">{EXAMPLES.map((x) => <li key={x}><button type="button" onClick={() => { setAsk(x); box.current?.focus(); }} className="min-h-11 rounded-full border border-obsidian/40 px-4 font-medium transition-colors hover:bg-obsidian hover:text-volt">{x}</button></li>)}</ul>
            <p className="max-w-sm text-dim">{text}</p>
          </div>
        </form>
      </div>
    </section>
  );
}

const COLUMNS = [
  ["Product", [["/how-it-works", "How it works"], ["/use-cases", "Use cases"], ["/#jobs", "Ten jobs"], ["/languages", "Languages"]]],
  ["Trust", [["/trust", "You approve first"], ["/trust#data", "Where your data goes"], ["/trust#limits", "What it cannot do"], ["/#questions", "Questions"]]],
  ["Start", [["/workspace", "Open the workspace"], ["/templates", "Templates"], ["/sign-in", "Sign in"], ["/sign-in?mode=register", "Create an account"]]],
] as const;

export function SiteFooter() {
  return (
    <footer className="wrap grid gap-x-12 gap-y-14 pt-20 pb-10 sm:grid-cols-3 lg:grid-cols-12">
      <div className="sm:col-span-3 lg:col-span-6"><Logo /><p className="mt-5 max-w-xs text-lg text-muted">Saksham (<span lang="hi">सक्षम</span>) is Hindi for capable.</p></div>
      {COLUMNS.map(([title, links]) => (
        <nav key={title} aria-label={title} className="lg:col-span-2"><p className="font-semibold">{title}</p><ul className="mt-3">{links.map(([href, label]) => <li key={href}><Link href={href} className="inline-block py-1.5 text-muted transition-colors hover:text-volt">{label}</Link></li>)}</ul></nav>
      ))}
      <p className="text-sm text-muted sm:col-span-3 lg:col-span-12">Built with Sarvam AI for the Year-End Hackathon 2026.</p>
    </footer>
  );
}
