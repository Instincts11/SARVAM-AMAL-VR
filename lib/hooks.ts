"use client";

import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
import type { Me } from "./types";

export const useMe = () => useQuery({ queryKey: ["me"], queryFn: () => api.get<Me>("/me"), retry: false, staleTime: 60_000 });

/** Interface text in the user's language, translated and cached by the backend. Falls back to English. */
export function useT() {
  const code = useMe().data?.preferred_language ?? "en-IN";
  const { data } = useQuery({
    queryKey: ["ui", code],
    queryFn: () => api.get<Record<string, string>>(`/ui/${code}`),
    enabled: code !== "en-IN",
    staleTime: Infinity,
  });
  return useCallback((text: string) => data?.[text] ?? text, [data]);
}

export type RecorderState = "idle" | "recording" | "processing";
const LIMIT_SECONDS = 28; // Saaras and Dictate accept clips of up to 30 seconds

export function useRecorder(onAudio: (audio: Blob) => Promise<void>, onError: (message: string) => void) {
  const [state, setState] = useState<RecorderState>("idle");
  const [seconds, setSeconds] = useState(0);
  const [level, setLevel] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const handlers = useRef({ onAudio, onError });
  useEffect(() => {
    handlers.current = { onAudio, onError };
  });

  const stop = useCallback(() => {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);

  const start = useCallback(async () => {
    if (!navigator.mediaDevices || typeof MediaRecorder === "undefined") {
      handlers.current.onError("This browser cannot record audio. You can type instead.");
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch {
      handlers.current.onError("Allow the microphone in your browser to speak, or type instead.");
      return;
    }
    const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    const chunks: Blob[] = [];
    const audio = new AudioContext();
    const meter = audio.createAnalyser();
    audio.createMediaStreamSource(stream).connect(meter);
    const samples = new Uint8Array(meter.fftSize);
    const began = performance.now();
    const timer = setInterval(() => {
      const elapsed = (performance.now() - began) / 1000;
      setSeconds(Math.floor(elapsed));
      meter.getByteTimeDomainData(samples);
      setLevel(Math.min(1, Math.max(...samples.map((s) => Math.abs(s - 128))) / 60));
      if (elapsed >= LIMIT_SECONDS && rec.state === "recording") rec.stop();
    }, 90);
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.onstop = async () => {
      clearInterval(timer);
      stream.getTracks().forEach((t) => t.stop());
      void audio.close();
      setLevel(0);
      setState("processing");
      try {
        await handlers.current.onAudio(new Blob(chunks, { type: rec.mimeType || "audio/webm" }));
      } catch (e) {
        handlers.current.onError(e instanceof Error ? e.message : "That did not work. Try again.");
      } finally {
        setState("idle");
        setSeconds(0);
      }
    };
    recorder.current = rec;
    rec.start(250);
    setState("recording");
  }, []);

  useEffect(() => stop, [stop]);
  return { state, seconds, level, start, stop, limit: LIMIT_SECONDS };
}

export async function transcribe(audio: Blob, language: string, mode: "instruction" | "notes") {
  const form = new FormData();
  form.append("file", audio, "speech");
  form.append("language", language);
  form.append("mode", mode);
  return api.post<{ text: string; language: string; confidence: number | null }>("/voice/transcribe", form);
}
