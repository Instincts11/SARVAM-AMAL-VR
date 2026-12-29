import type { Metadata } from "next";
import { ExecutionPage } from "@/features/execution";

export const metadata: Metadata = { title: "Task details" };

export default function Page() {
  return <ExecutionPage />;
}
