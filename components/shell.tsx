"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AudioLines, Bell, CalendarClock, History, Home, LayoutTemplate, LogOut, Menu, MessageSquareText, Plus, Radio, SearchCheck, Settings, ShieldCheck, SquareCheckBig } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { when } from "@/lib/format";
import { useMe, useT } from "@/lib/hooks";
import { LANGUAGES, langTag } from "@/lib/languages";
import type { Me } from "@/lib/types";
import { Logo, Mark } from "./brand";
import { ConsentNeeded } from "./compliance";
import { Conversations } from "./conversations";
import { useToast } from "./providers";
import { Dialog, LoadError, Skeleton } from "./ui";

const NAV = [
  ["/dashboard", "Home", Home], ["/workspace", "Workspace", MessageSquareText], ["/tasks", "Tasks", SquareCheckBig],
  ["/research", "Research", SearchCheck], ["/voice", "Voice notes", AudioLines],
  ["/templates", "Templates", LayoutTemplate], ["/automations", "Automations", CalendarClock],
  ["/activity", "Activity", History], ["/sarvam", "Sarvam", Radio], ["/compliance", "Privacy", ShieldCheck], ["/settings", "Settings", Settings],
] as const;

/** What a phone shows at the bottom. Everything else is under More. */
const FIRST: string[] = ["/dashboard", "/workspace", "/tasks", "/activity"];

type Notice = { id: string; title: string; link: string; read: boolean; created_at: string };

function Bells() {
  const t = useT();
  const cache = useQueryClient();
  const [open, setOpen] = useState(false);
  const { data = [] } = useQuery({ queryKey: ["notifications"], queryFn: () => api.get<Notice[]>("/notifications"), refetchInterval: 30_000 });
  const unread = data.filter((n) => !n.read).length;
  const close = () => {
    setOpen(false);
    if (unread) void api.post("/notifications/read").then(() => cache.invalidateQueries({ queryKey: ["notifications"] }));
  };
  return (
    <>
      <button className="icon-btn relative" onClick={() => setOpen(true)} aria-label={unread ? `${unread} new notifications` : t("Notifications")}>
        <Bell className="size-5" />
        {unread > 0 && <span className="absolute top-1.5 right-1.5 min-w-4 rounded-full bg-volt px-1 text-center text-xs leading-4 font-bold text-obsidian">{unread}</span>}
      </button>
      <Dialog open={open} onClose={close} title={t("Notifications")}>
        {data.length === 0 && <p className="text-muted">Reminders and results will appear here.</p>}
        <ul className="max-h-[50vh] divide-y divide-line overflow-y-auto">
          {data.map((n) => (
            <li key={n.id} className="py-3">
              <Link href={n.link || "/dashboard"} onClick={close} className={n.read ? "text-muted" : "font-semibold"}>{n.title}</Link>
              <p className="text-sm text-muted">{when(n.created_at)}</p>
            </li>
          ))}
        </ul>
        <button className="btn btn-quiet mt-4 w-full" onClick={close}>Close</button>
      </Dialog>
    </>
  );
}

export function LanguagePicker({ me }: { me: Me }) {
  const cache = useQueryClient();
  const toast = useToast();
  return (
    <select aria-label="Language" value={me.preferred_language} className="min-h-11 rounded-lg border border-line bg-coal px-2"
      onChange={async (e) => {
        try {
          cache.setQueryData(["me"], await api.patch<Me>("/me", { preferred_language: e.target.value, response_language: e.target.value }));
        } catch (err) {
          toast((err as Error).message, true);
        }
      }}>
      {LANGUAGES.map(([code, native]) => <option key={code} value={code}>{native}</option>)}
    </select>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const cache = useQueryClient();
  const t = useT();
  const { data: me, error, refetch } = useMe();
  const [more, setMore] = useState(false);
  const signedOut = error instanceof ApiError && error.status === 401;
  useEffect(() => {
    if (signedOut) router.replace(`/sign-in?next=${encodeURIComponent(path + window.location.search)}`);
  }, [signedOut, router, path]);

  if (!me)
    return (
      <div className="mx-auto max-w-2xl space-y-6 p-6 pt-16">
        <Mark className="size-14 text-volt" />
        {error && !signedOut ? <LoadError error={error} retry={() => void refetch()} /> : <Skeleton />}
      </div>
    );

  const active = (href: string) => path === href || path.startsWith(`${href}/`);
  const signOut = async () => {
    await api.post("/auth/logout");
    cache.clear();
    router.replace("/");
  };
  const item = ([href, label, Icon]: (typeof NAV)[number], rail = false) => (
    <Link key={href} href={href} onClick={() => setMore(false)} aria-current={active(href) ? "page" : undefined}
      className={`relative flex ${rail ? "min-h-10" : "min-h-11"} items-center gap-3 rounded-lg px-3 font-medium transition-colors ${active(href) ? "text-chalk" : "text-muted hover:text-chalk"}`}>
      {active(href) && <motion.span layoutId={rail ? "nav-rail" : "nav-sheet"} className="absolute inset-0 rounded-lg bg-lift" />}
      <Icon className={`relative size-5 ${active(href) ? "text-volt" : ""}`} /><span className="relative">{t(label)}</span>
    </Link>
  );

  return (
    <div lang={langTag(me.preferred_language)} className="md:grid md:min-h-dvh md:grid-cols-[15.5rem_minmax(0,1fr)]">
      <a href="#main" className="sr-only z-50 bg-volt p-3 text-obsidian focus:not-sr-only focus:fixed">Skip to content</a>
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-coal p-4 md:flex">
        <Link href="/dashboard" className="mb-2.5 px-1 py-1"><Logo /></Link>
        <Link href="/workspace" className="btn btn-main mb-3 justify-start !px-3"><Plus className="size-5" />{t("New task")}</Link>
        <div className="-mx-4 min-h-0 flex-1 overflow-y-auto px-4 pt-0.5 [scrollbar-width:thin] [scrollbar-color:var(--color-line)_transparent]"><Conversations><nav aria-label="Main" className="space-y-0.5">{NAV.map((n) => item(n, true))}</nav></Conversations></div>
        <div className="mt-2 border-t border-line pt-3">
          <div className="flex items-center gap-1 pl-3"><div className="min-w-0 flex-1"><p className="truncate font-semibold">{me.name}</p>{me.is_guest && <Link href="/sign-in?mode=register" className="block py-0.5 text-volt underline">Save your work</Link>}</div>
            <button onClick={signOut} aria-label={t("Sign out")} title={t("Sign out")} className="icon-btn"><LogOut className="size-5" /></button></div>
        </div>
      </aside>
      <div className="flex min-w-0 flex-col">
        <div className="sticky top-0 z-30 border-b border-line bg-obsidian/95 backdrop-blur"><div className="mx-auto flex h-[3.75rem] max-w-[120rem] items-center gap-2 px-5 sm:px-8 lg:px-10">
          <Link href="/dashboard" className="text-volt md:hidden" aria-label="SAKSHAM home"><Mark /></Link>
          {!me.sarvam_connected && <p className="hidden text-sm text-warn sm:block">Sarvam is not connected. Templates work; voice and free text need an API key.</p>}
          <div className="ml-auto flex items-center gap-1"><LanguagePicker me={me} /><Bells /></div>
        </div></div>
        <main id="main" className="min-w-0 flex-1 pb-24 md:pb-8"><ConsentNeeded />{children}</main>
      </div>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-coal pb-[env(safe-area-inset-bottom)] md:hidden">
        {NAV.filter((n) => FIRST.includes(n[0])).map(([href, label, Icon]) => (
          <Link key={href} href={href} aria-current={active(href) ? "page" : undefined}
            className={`flex min-h-16 min-w-0 flex-col items-center justify-center text-sm ${active(href) ? "text-volt" : "text-muted"}`}>
            <Icon className="size-6" /><span className="max-w-full truncate px-1">{t(label)}</span>
          </Link>
        ))}
        <button onClick={() => setMore(true)} className="flex min-h-16 flex-col items-center justify-center text-sm text-muted"><Menu className="size-6" />{t("More")}</button>
      </nav>
      <Dialog open={more} onClose={() => setMore(false)} title={me.name}>
        <nav aria-label="More" className="space-y-1">{NAV.filter((n) => !FIRST.includes(n[0])).map((n) => item(n))}</nav>
        {me.is_guest && <Link href="/sign-in?mode=register" className="btn btn-main mt-4 w-full">Save your work</Link>}
        <button onClick={signOut} className="btn btn-quiet mt-3 w-full">{t("Sign out")}</button>
      </Dialog>
    </div>
  );
}
