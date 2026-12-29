import { Suspense } from "react";
import { Shell } from "@/components/shell";
import { Skeleton } from "@/components/ui";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-2xl p-6 pt-16"><Skeleton /></div>}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
