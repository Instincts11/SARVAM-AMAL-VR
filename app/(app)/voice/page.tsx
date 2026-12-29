import type { Metadata } from "next";
import { VoiceNotes } from "@/features/voice-notes";

export const metadata: Metadata = { title: "Voice notes" };

export default function Page() {
  return <VoiceNotes />;
}
