"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark, Trash2 } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { useT } from "@/lib/hooks";
import type { ConversationInfo } from "@/lib/types";
import { Confirm, Skeleton } from "./ui";

/**
 * Search and past conversations. `children` (the menu, in the sidebar) sits between the two;
 * while you are searching, the matches come first, right under the box.
 */
export function Conversations({ onPick, children }: { onPick?: () => void; children?: ReactNode }) {
  const cache = useQueryClient();
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const current = path === "/workspace" ? params.get("c") : null;
  const t = useT();
  const [q, setQ] = useState("");
  const [doomed, setDoomed] = useState<ConversationInfo | null>(null);
  const { data } = useQuery({ queryKey: ["conversations", q], queryFn: () => api.get<ConversationInfo[]>(`/conversations?q=${encodeURIComponent(q)}`), placeholderData: (x) => x });
  const refresh = () => void cache.invalidateQueries({ queryKey: ["conversations"] });
  const save = useMutation({ mutationFn: (c: ConversationInfo) => api.patch(`/conversations/${c.id}`, { saved: !c.saved }), onSuccess: refresh });
  const remove = useMutation({ mutationFn: (id: string) => api.delete(`/conversations/${id}`), onSuccess: (_, id) => { refresh(); if (id === current) router.push("/workspace"); } });
  const list = !data ? <Skeleton /> : data.length === 0 ? <p className="px-3 text-sm text-muted">{q ? "Nothing matches." : "Your conversations will be listed here."}</p> : (
    <ul>
      {[...data].sort((a, b) => Number(b.saved) - Number(a.saved)).map((c) => (
        <li key={c.id} className={`flex items-center rounded-lg ${c.id === current ? "bg-lift" : "hover:bg-lift/50"}`}>
          <Link href={`/workspace?c=${c.id}`} onClick={onPick} title={c.title} className="min-w-0 flex-1 truncate py-2.5 pl-3">{c.title}</Link>
          <button className="icon-btn !w-9" aria-pressed={c.saved} aria-label={`Keep ${c.title}`} onClick={() => save.mutate(c)}><Bookmark className={`size-4 ${c.saved ? "fill-volt text-volt" : ""}`} /></button>
          <button className="icon-btn -ml-1 !w-9" aria-label={`Delete ${c.title}`} onClick={() => setDoomed(c)}><Trash2 className="size-4" /></button>
        </li>
      ))}
    </ul>
  );
  return (
    <>
      <input type="search" className="input mb-4" placeholder={t("Search")} aria-label="Search conversations" value={q} onChange={(e) => setQ(e.target.value)} />
      {q && <div className="mb-4">{list}</div>}
      {children}
      {!q && <section aria-label="Conversations" className={children ? "mt-5 border-t border-line pt-4" : ""}>{list}</section>}
      <Confirm open={!!doomed} onClose={() => setDoomed(null)} title="Delete this conversation?" body="The messages are removed for good. Files and tasks it created are kept." action="Delete" onConfirm={() => doomed && remove.mutate(doomed.id)} />
    </>
  );
}
