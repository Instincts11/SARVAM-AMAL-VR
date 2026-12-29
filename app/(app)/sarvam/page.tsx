import type { Metadata } from "next";
import { SarvamUsage } from "@/features/sarvam";

export const metadata: Metadata = { title: "Sarvam inside" };

export default function Page() {
  return <SarvamUsage />;
}
