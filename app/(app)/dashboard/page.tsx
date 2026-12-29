import type { Metadata } from "next";
import { Dashboard } from "@/features/dashboard";

export const metadata: Metadata = { title: "Home" };

export default function Page() {
  return <Dashboard />;
}
