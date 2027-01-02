import type { Metadata } from "next";
import { CompliancePage } from "@/features/compliance";

export const metadata: Metadata = { title: "Privacy" };

export default function Page() {
  return <CompliancePage />;
}
