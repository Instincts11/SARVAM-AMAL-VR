"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Logo, Mark, Saathi } from "@/components/brand";
import { api, ApiError } from "@/lib/api";
import type { Me } from "@/lib/types";

export function SignIn() {
  const params = useSearchParams();
  const router = useRouter();
  const cache = useQueryClient();
  const [chosen, setRegister] = useState<boolean | null>(null);
  const register = chosen ?? params.get("mode") === "register";
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const asked = params.get("next") ?? "";
  const next = /^\/(?![/\\])/.test(asked) ? asked : "/dashboard"; // same-site paths only
  const enter = useMutation({
    mutationFn: (how: "guest" | "form") => how === "guest" ? api.post<Me>("/auth/guest") : register ? api.post<Me>("/auth/register", f) : api.post<Me>("/auth/login", { email: f.email, password: f.password }),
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
    <main className="grid min-h-dvh lg:grid-cols-[1.2fr_1fr]">
      {/* "Say it", in the languages SAKSHAM hears */}
      <div aria-hidden className="hidden flex-col justify-between overflow-hidden bg-volt p-10 text-obsidian lg:flex">
        <Mark className="size-16" />
        <div className="text-[clamp(3.5rem,7vw,7.5rem)] leading-[1.18] font-extrabold"><p>പറയൂ</p><p>कहिए</p><p>சொல்லுங்கள்</p><p className="display">Say it.</p></div>
      </div>
      <div className="mx-auto flex w-full max-w-md flex-col justify-center p-6">
      <Link href="/" className="mb-10 lg:mb-14"><Logo /></Link>
      <h1 className="h1 mb-6 !text-4xl">{register ? "Create your account" : "Welcome back"}</h1>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); enter.mutate("form"); }}>
        {register && input("name", "Name", "text", "name")}
        {input("email", "Email", "email", "email")}
        {input("password", "Password", "password", register ? "new-password" : "current-password")}
        {error && <p role="alert" className="text-bad">{error.message}</p>}
        <button className="btn btn-main w-full" disabled={enter.isPending}>{register ? "Create account" : "Sign in"}</button>
      </form>
      <button className="mt-3 min-h-11 text-muted hover:text-chalk" onClick={() => { setRegister(!register); enter.reset(); }}>{register ? "I already have an account" : "I am new here"}</button>
      <div className="mt-6 flex items-center gap-4 border-t border-line pt-6">
        <Saathi className="size-16 shrink-0" />
        <div><button className="btn btn-quiet" disabled={enter.isPending} onClick={() => enter.mutate("guest")}>Try it without an account</button><p className="mt-1 text-sm text-muted">You can save your work later. Guest data is removed after 14 days.</p></div>
      </div>
      </div>
    </main>
  );
}
