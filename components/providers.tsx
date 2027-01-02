"use client";

import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CheckCircle2, X, XCircle } from "lucide-react";
import { MotionConfig } from "motion/react";
import { createContext, useCallback, useContext, useState } from "react";
import { ApiError } from "@/lib/api";

type Toast = { id: number; text: string; bad: boolean };
const ToastContext = createContext<(text: string, bad?: boolean) => void>(() => {});
export const useToast = () => useContext(ToastContext);

let nextId = 0;

export function Providers({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const drop = useCallback((id: number) => setToasts((all) => all.filter((t) => t.id !== id)), []);
  const show = useCallback((text: string, bad = false) => {
    const id = ++nextId;
    setToasts((all) => [...all.slice(-2), { id, text, bad }]);
    setTimeout(() => drop(id), bad ? 8000 : 4500);
  }, [drop]);
  const [client] = useState(() => new QueryClient({
    defaultOptions: { queries: { retry: (n, e) => n < 2 && !(e instanceof ApiError && e.status >= 400 && e.status < 500), refetchOnWindowFocus: true } },
    mutationCache: new MutationCache({
      // Field problems are shown next to the field instead.
      onError: (e) => { if (!(e instanceof ApiError && (Object.keys(e.fields).length || e.found.length))) show(e.message, true); },
    }),
  }));

  return (
    <QueryClientProvider client={client}>
      <ToastContext value={show}>
        <MotionConfig reducedMotion="user" transition={{ type: "spring", stiffness: 420, damping: 38 }}>{children}</MotionConfig>
        <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-24 z-50 flex flex-col items-center gap-2 md:bottom-6">
          {toasts.map((t) => (
            <div key={t.id} className="rise pointer-events-auto flex max-w-md items-center gap-3 rounded-lg border border-line bg-lift py-1 pl-4 shadow-xl shadow-black/40">
              {t.bad ? <XCircle className="size-5 shrink-0 text-bad" /> : <CheckCircle2 className="size-5 shrink-0 text-volt" />}
              <span className="py-2">{t.text}</span>
              <button className="icon-btn" onClick={() => drop(t.id)} aria-label="Dismiss"><X className="size-4" /></button>
            </div>
          ))}
        </div>
      </ToastContext>
    </QueryClientProvider>
  );
}
