"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Logo, Mark, Saathi } from "@/components/brand";
import { AgreeBox } from "@/components/compliance";
import { api, ApiError } from "@/lib/api";
import type { Me } from "@/lib/types";

export function SignIn() {
  const params = useSearchParams();
  const router = useRouter();
  const cache = useQueryClient();
  const [chosen, setRegister] = useState<boolean | null>(null);
  const register = chosen ?? params.get("mode") === "register";
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [agreed, setAgreed] = useState(false);
  const asked = params.get("next") ?? "";
  const next = /^\/(?![/\\])/.test(asked) ? asked : "/dashboard"; // same-site paths only
  const enter = useMutation({
    mutationFn: (how: "guest" | "form") => how === "guest" ? api.post<Me>("/auth/guest", { agreed }) : register ? api.post<Me>("/auth/register", { ...f, agreed }) : api.post<Me>("/auth/login", { email: f.email, password: f.password }),
    onSuccess: (me) => { cache.clear(); cache.setQueryData(["me"], me); router.replace(me.onboarded ? next : `/onboarding?next=${encodeURIComponent(next)}`); },
  });
  const error = enter.error instanceof ApiError ? enter.error : null;
  const input = (k: keyof typeof f, label: string, type: string, auto: string) => (
    <label className="block"><span className="label">{label}</span>
      <input className={`input ${error?.fields[k] ? "border-bad" : ""}`} type={type} autoComplete={auto} required minLength={k === "password" && register ? 8 : undefined} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
      {k === "password" && register && <span className="text-sm text-muted">At least 8 characters</span>}
    </label>
  );
  return (
    <main className="sign-in grid min-h-dvh lg:grid-cols-2">
      {/* "Say it", in the languages SAKSHAM hears */}
      <div className="hidden flex-col justify-between gap-12 overflow-hidden bg-volt p-12 text-obsidian lg:flex">
        <Mark className="size-14" />
        <div aria-hidden className="text-[clamp(3rem,5.4vw,5.5rem)] leading-[1.25] font-semibold tracking-tight"><p lang="ml">പറയൂ</p><p lang="hi">कहिए</p><p lang="ta">சொல்லுங்கள்</p><p>Say it.</p></div>
        <dl className="grid grid-cols-3 gap-8 border-t border-obsidian/30 pt-6">{[["You approve first", "Nothing is made until you say yes."], ["No invented figures", "A missing price becomes a question."], ["Eleven languages", "Speak or type in the one you prefer."]].map(([k, v]) => <div key={k}><dt className="font-bold">{k}</dt><dd className="mt-1 text-sm">{v}</dd></div>)}</dl>
      </div>
      <div className="mx-auto flex w-full max-w-md flex-col justify-center p-6">
      <Link href="/" className="mb-10 lg:mb-14"><Logo /></Link>
      <h1 className="h1 !text-4xl">{register ? "Create your account" : "Welcome back"}</h1>
      <p className="mt-3 mb-8 text-muted">{register ? "Keep your tasks, files and conversations. If you started as a guest, everything you made comes with you." : "Sign in to pick up where you left off. Your tasks and files are waiting."}</p>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); enter.mutate("form"); }}>
        {register && input("name", "Name", "text", "name")}
        {input("email", "Email", "email", "email")}
        {input("password", "Password", "password", register ? "new-password" : "current-password")}
        {register && <AgreeBox on={agreed} onChange={setAgreed} />}
        {error && <p role="alert" className="text-bad">{error.message}</p>}
        <button className="btn btn-main w-full" disabled={enter.isPending || (register && !agreed)}>{register ? "Create account" : "Sign in"}</button>
      </form>
      <button className="mt-3 min-h-11 text-muted hover:text-chalk" onClick={() => { setRegister(!register); enter.reset(); }}>{register ? "I already have an account" : "I am new here"}</button>
      <div className="mt-6 border-t border-line pt-6">{!register && <AgreeBox on={agreed} onChange={setAgreed} />}<div className={`flex items-center gap-4 ${register ? "" : "mt-5"}`}>
        <Saathi className="size-16 shrink-0" />
        <div><button className="btn btn-quiet" disabled={enter.isPending || !agreed} onClick={() => enter.mutate("guest")}>Try it without an account</button><p className="mt-1 text-sm text-muted">You can save your work later. Guest data is removed after 14 days.</p></div>
      </div></div>
      </div>
    </main>
  );
}
