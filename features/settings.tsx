"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/components/providers";
import { Confirm, Guide, PageHead } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import Link from "next/link";
import { useMe, useT } from "@/lib/hooks";
import { LANGUAGES, PROFESSIONS } from "@/lib/languages";
import type { Me } from "@/lib/types";

const slug = (s: string) => s.toLowerCase().replaceAll(" ", "-");
const SECTIONS = ["Profile", "Business", "Language", "Work", "Notifications", "Permissions", "Your data"];
const Section = ({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) => (
  <section id={slug(title)} className="scroll-mt-20 grid gap-x-12 gap-y-6 border-b border-line py-10 first:pt-0 xl:grid-cols-[1fr_1.7fr]"><div><h2 className="h2">{title}</h2>{note && <p className="mt-1.5 text-muted">{note}</p>}</div><div className="min-w-0 space-y-5">{children}</div></section>
);
const NOTICES = [["reminders", "Reminders"], ["automations", "Automation results"], ["failures", "Jobs that fail"]];

export function SettingsPage() {
  const { data: me } = useMe();
  return me ? <Form me={me} /> : null;
}

function Form({ me }: { me: Me }) {
  const t = useT();
  const cache = useQueryClient();
  const router = useRouter();
  const toast = useToast();
  const [f, setF] = useState({
    name: me.name, profession: me.profession, organisation: me.organisation, gstin: me.gstin, address: me.address, work_description: me.work_description, preferred_language: me.preferred_language,
    response_language: me.response_language, timezone: me.timezone, output_style: me.preferences.output_style, speaking_style: me.preferences.speaking_style, voice_pace: me.preferences.voice_pace,
    notifications: me.preferences.notifications, retention_days: me.preferences.retention_days ?? 0,
  });
  const [ask, setAsk] = useState<"account" | "chats" | "leave" | null>(null);
  const uploads = useQuery({ queryKey: ["uploads"], queryFn: () => api.get<{ id: string; filename: string }[]>("/uploads") });
  const save = useMutation({ mutationFn: () => api.patch<Me>("/me", f), onSuccess: (m) => { cache.setQueryData(["me"], m); setF((old) => ({ ...old, gstin: m.gstin })); void cache.invalidateQueries({ queryKey: ["compliance"] }); void cache.invalidateQueries({ queryKey: ["conversation"] }); toast("Settings saved"); } });
  const wrong = save.error instanceof ApiError ? save.error.fields : {};
  const dropUpload = useMutation({ mutationFn: (id: string) => api.delete(`/uploads/${id}`), onSettled: () => void uploads.refetch() });
  const dropChats = useMutation({
    mutationFn: async () => { for (;;) { const all = await api.get<{ id: string }[]>("/conversations"); if (!all.length) return; for (const c of all) await api.delete(`/conversations/${c.id}`); } },
    onSuccess: () => { void cache.invalidateQueries({ queryKey: ["conversations"] }); toast("Conversations deleted"); },
  });
  const dropAccount = useMutation({ mutationFn: () => api.delete("/me"), onSuccess: () => { cache.clear(); router.replace("/"); } });
  const leave = useMutation({ mutationFn: () => api.post("/auth/logout-everywhere"), onSuccess: () => { cache.clear(); router.replace("/sign-in"); } });
  const text = (k: "name" | "organisation" | "work_description" | "gstin" | "address", label: string, most = 300) => <label className="block"><span className="label">{label}</span><input className={`input ${wrong[k] ? "border-bad" : ""}`} maxLength={most} aria-invalid={!!wrong[k]} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />{wrong[k] && <span role="alert" className="text-sm text-bad">{wrong[k]}</span>}</label>;
  const lang = (k: "preferred_language" | "response_language", label: string) => <label className="block"><span className="label">{label}</span><select className="input" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })}>{LANGUAGES.map(([c, n, en]) => <option key={c} value={c}>{n} ({en})</option>)}</select></label>;
  return (
    <form className="page" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <PageHead title={t("Settings")} action={<button className="btn btn-main" disabled={save.isPending}>{t("Save changes")}</button>}>{t("Your language, your working details, and control over everything SAKSHAM keeps.")}</PageHead>
      <div className="grid gap-x-16 lg:grid-cols-[11rem_minmax(0,1fr)]">
      <nav aria-label="Settings sections" className="hidden lg:block"><ul className="sticky top-24 space-y-1">{SECTIONS.map((x) => <li key={x}><a href={`#${slug(x)}`} className="block py-1.5 text-muted transition-colors hover:text-chalk">{t(x)}</a></li>)}</ul></nav>
      <div>
      <Section title="Profile" note="Your business name appears on quotations and invoices.">
        {text("name", "Name")}
        <label className="block"><span className="label">Work</span><select className="input" value={f.profession} onChange={(e) => setF({ ...f, profession: e.target.value })}><option value="">Not set</option>{PROFESSIONS.map((p) => <option key={p}>{p}</option>)}</select></label>
        {text("organisation", "Business, school or organisation")}{text("work_description", "What you do")}
      </Section>
      <Section title="Business" note="Shown on your invoices. Leave the GSTIN empty if you are not registered for GST.">{text("gstin", "Your GSTIN", 30)}{text("address", "Business address", 400)}</Section>
      <Section title="Language" note="You can speak or type in any of these at any time.">{lang("preferred_language", "Screen language")}{lang("response_language", "Reply and document language")}
        <label className="block"><span className="label">How SAKSHAM talks to you</span><select className="input" value={f.speaking_style} onChange={(e) => setF({ ...f, speaking_style: e.target.value })}><option value="modern-colloquial">Everyday speech</option><option value="formal">Formal</option><option value="code-mixed">Mixed with English words</option></select></label>
        <label className="block"><span className="label">Voice speed</span><select className="input" value={f.voice_pace} onChange={(e) => setF({ ...f, voice_pace: Number(e.target.value) })}><option value={0.8}>Slow</option><option value={1}>Normal</option><option value={1.2}>Fast</option></select></label>
      </Section>
      <Section title="Work" note="Used for reminder times, due dates and the length of drafted documents.">
        <label className="block"><span className="label">Time zone</span><select className="input" value={f.timezone} onChange={(e) => setF({ ...f, timezone: e.target.value })}>{[...new Set([me.timezone, "Asia/Kolkata", ...Intl.supportedValuesOf("timeZone")])].map((z) => <option key={z}>{z}</option>)}</select></label>
        <label className="block"><span className="label">Writing style</span><select className="input" value={f.output_style} onChange={(e) => setF({ ...f, output_style: e.target.value })}><option value="concise">Short and clear</option><option value="detailed">More detail</option></select></label>
      </Section>
      <Section title="Notifications" note="These appear under the bell. Nothing is sent by email or phone.">{NOTICES.map(([k, label]) => <label key={k} className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5" checked={f.notifications[k] ?? true} onChange={(e) => setF({ ...f, notifications: { ...f.notifications, [k]: e.target.checked } })} />{label}</label>)}</Section>
      <Section title="Permissions" note="SAKSHAM has no access to your email, contacts or phone.">
        <p>{me.sarvam_connected ? "Sarvam AI is connected. It receives your instructions, recordings and attached documents so it can understand them." : "Sarvam AI is not connected on this server."}</p>
        <p className="text-muted">Adding tasks, reminders and files happens only after you approve a plan. You can stop microphone access in your browser settings. To stop all sending, take your agreement back on the <Link className="link" href="/compliance">Privacy page</Link>.</p>
      </Section>
      <Section title="Your data" note="What you provide is used for your tasks. SAKSHAM does not train a model with it.">
        <label className="block"><span className="label">Delete old conversations</span><select className="input" value={f.retention_days} onChange={(e) => setF({ ...f, retention_days: Number(e.target.value) })}><option value={0}>Only when I delete them</option><option value={30}>After 30 days</option><option value={90}>After 90 days</option><option value={365}>After a year</option></select></label>
        <div><p className="label">Text read from your documents</p>{uploads.data?.length ? <ul>{uploads.data.map((u) => <li key={u.id} className="flex items-center justify-between gap-3"><span className="truncate">{u.filename}</span><button type="button" className="btn text-bad" onClick={() => dropUpload.mutate(u.id)}>Delete</button></li>)}</ul> : <p className="text-muted">None stored. SAKSHAM never keeps the original files.</p>}</div>
        <div className="flex flex-wrap gap-3"><a className="btn btn-quiet" href="/api/me/export" download>Download my data</a><button type="button" className="btn btn-quiet" disabled={leave.isPending} onClick={() => me.is_guest ? setAsk("leave") : leave.mutate()}>Sign out on every device</button></div>
        <div className="flex flex-wrap gap-3"><button type="button" className="btn btn-bad" onClick={() => setAsk("chats")}>Delete all conversations</button><button type="button" className="btn btn-bad" onClick={() => setAsk("account")}>Delete my account</button></div>
      </Section>
      </div>
      </div>
      <Guide page="settings" />
      <Confirm open={ask === "chats"} onClose={() => setAsk(null)} title="Delete all conversations?" body="Every message is removed for good. Your tasks and files are kept." action="Delete all" onConfirm={() => dropChats.mutate()} />
      <Confirm open={ask === "leave"} onClose={() => setAsk(null)} title="Sign out as a guest?" body="A guest cannot sign in again, so you would lose access to this work. Create an account first if you want to keep it." action="Sign out" onConfirm={() => leave.mutate()} />
      <Confirm open={ask === "account"} onClose={() => setAsk(null)} title="Delete your account?" body="Your profile, conversations, tasks, files and history are removed for good. This cannot be undone." action="Delete my account" onConfirm={() => dropAccount.mutate()} />
    </form>
  );
}
