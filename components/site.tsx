"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo, Saathi } from "./brand";

const LINKS = [["/how-it-works", "How it works"], ["/use-cases", "Use cases"], ["/#languages", "Languages"], ["/trust", "Trust"]];

export function SiteHeader() {
  const path = usePathname();
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = () => setSolid(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={`fixed inset-x-0 top-0 z-40 border-b transition-colors ${solid || open ? "border-line bg-obsidian/95 backdrop-blur" : "border-transparent"}`}>
      <a href="#main" className="sr-only z-50 bg-volt p-3 text-obsidian focus:not-sr-only focus:fixed">Skip to content</a>
      <div className="wrap flex h-[4.5rem] items-center">
        <Link href="/" aria-label="SAKSHAM home" className="flex"><Logo /></Link>
        <nav aria-label="Main" className="mx-auto hidden gap-8 lg:flex">
          {LINKS.map(([href, label]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className="py-2 text-soft transition-colors hover:text-chalk aria-[current]:text-volt">{label}</Link>)}
        </nav>
        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <Link href="/sign-in" className="btn hidden text-soft hover:text-chalk sm:inline-flex">Sign in</Link>
          <Link href="/workspace" className="btn btn-main">Get started</Link>
          <button className="icon-btn -mr-2 lg:hidden" aria-expanded={open} aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
        </div>
      </div>
      {open && (
        <nav aria-label="Menu" className="wrap rise border-t border-line pt-2 pb-6 lg:hidden">
          {[...LINKS, ["/sign-in", "Sign in"]].map(([href, label]) => <Link key={href} href={href} onClick={() => setOpen(false)} className="block border-b border-line py-4 text-2xl font-semibold tracking-tight">{label}</Link>)}
        </nav>
      )}
    </header>
  );
}

const COLUMNS = [
  ["Product", [["/how-it-works", "How it works"], ["/use-cases", "Use cases"], ["/#jobs", "Ten jobs"], ["/#languages", "Languages"]]],
  ["Trust", [["/trust", "Privacy and control"], ["/trust#data", "What is kept"], ["/trust#limits", "Known limits"], ["/#questions", "Questions"]]],
  ["Start", [["/workspace", "Open the workspace"], ["/templates", "Templates"], ["/sign-in", "Sign in"], ["/sign-in?mode=register", "Create an account"]]],
] as const;

export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="wrap grid gap-x-12 gap-y-12 py-16 sm:grid-cols-3 lg:grid-cols-12">
        <div className="sm:col-span-3 lg:col-span-6"><Logo /><p className="mt-4 max-w-sm text-muted">Say what you need in your own language. SAKSHAM asks, plans, does the work and checks it.</p></div>
        {COLUMNS.map(([title, links]) => (
          <nav key={title} aria-label={title} className="lg:col-span-2"><p className="font-semibold">{title}</p><ul className="mt-3">{links.map(([href, label]) => <li key={href}><Link href={href} className="inline-block py-1.5 text-muted transition-colors hover:text-chalk">{label}</Link></li>)}</ul></nav>
        ))}
      </div>
      <div className="wrap"><p className="border-t border-line py-6 text-sm text-muted">Built with Sarvam AI for the Year-End Hackathon 2026.</p></div>
    </footer>
  );
}

/** Title on the left five columns, detail on the right seven. Every section shares these edges. */
export function Split({ title, intro, children, id, sticky = true, className = "" }: { title: string; intro?: string; children: React.ReactNode; id?: string; sticky?: boolean; className?: string }) {
  return (
    <section id={id} className={`scroll-mt-16 ${className}`}>
      <div className="wrap band grid gap-x-12 gap-y-12 lg:grid-cols-12">
        <div className={`lg:col-span-5 ${sticky ? "lg:sticky lg:top-32 lg:self-start" : ""}`}><h2 className="hx">{title}</h2>{intro && <p className="lead mt-6 max-w-md">{intro}</p>}</div>
        <div className="min-w-0 lg:col-span-7">{children}</div>
      </div>
    </section>
  );
}

export function PageHero({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="wrap grid gap-x-12 gap-y-8 pt-36 pb-16 sm:pt-44 lg:grid-cols-12 lg:pb-24">
      <h1 className="h0 lg:col-span-12">{title}</h1>
      <div className="lead lg:col-span-7 lg:col-start-6">{children}</div>
    </section>
  );
}

export function Closing({ title, text }: { title: string; text: string }) {
  return (
    <section className="border-t border-line bg-coal">
      <div className="wrap band grid items-end gap-x-12 gap-y-10 lg:grid-cols-12">
        <h2 className="hx lg:col-span-8">{title}</h2>
        <div className="lg:col-span-4"><Saathi className="mb-6 size-20" /><p className="mb-6 text-soft">{text}</p><Link href="/workspace" className="btn btn-main btn-lg">Start with one task</Link></div>
      </div>
    </section>
  );
}
