import type { Metadata } from "next";
import { Workspace } from "@/features/workspace";

export const metadata: Metadata = { title: "Workspace" };

export default function Page() {
  return <Workspace />;
}
