import { api } from "./api";
import { toPcm } from "./wav";

export type Line = { who: "you" | "agent"; text: string };
type Events = { onLine: (line: Line) => void; onState: (state: "connecting" | "live" | "ended") => void; onError: (message: string) => void };

const MIC = `registerProcessor("mic", class extends AudioWorkletProcessor {
  process([[ch]]) { if (ch) this.port.postMessage(ch.slice()); return true; }
})`;
const RATE = 16_000;
const LIMIT_MS = 5 * 60_000; // Voice Agents are charged by the minute

/**
 * A live talk with a Sarvam Voice Agent. Our server asks Sarvam for a signed address, and the browser connects to it
 * directly, using the messages of Sarvam's own SDK. The API key never reaches this file.
 */
export async function startTalk({ onLine, onState, onError }: Events): Promise<() => void> {
  onState("connecting");
  const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } });
  const context = new AudioContext({ sampleRate: RATE });
  let socket: WebSocket | undefined;
  let over = false;
  let playAt = 0;
  const playing = new Set<AudioBufferSourceNode>();
  const quiet = () => { playing.forEach((s) => s.stop()); playing.clear(); playAt = 0; };
  const stop = () => {
    if (over) return;
    over = true;
    clearTimeout(limit);
    mic.getTracks().forEach((t) => t.stop());
    quiet();
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ origin: "client", type: "client.action.interaction_end", timestamp: Date.now() / 1000 }));
    socket?.close();
    void context.close();
    onState("ended");
  };
  const limit = setTimeout(stop, LIMIT_MS);
  try {
    const { url } = await api.post<{ url: string }>("/voice-agent/session");
    const worklet = URL.createObjectURL(new Blob([MIC], { type: "text/javascript" }));
    await context.audioWorklet.addModule(worklet);
    URL.revokeObjectURL(worklet);
    socket = new WebSocket(url);
  } catch (e) {
    stop();
    throw e;
  }
  const ws = socket;
  const send = (type: string, body: object = {}) => {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ origin: "client", type, timestamp: Date.now() / 1000, ...body }));
  };
  const base64 = (pcm: Int16Array) => btoa(Array.from(new Uint8Array(pcm.buffer), (b) => String.fromCharCode(b)).join(""));
  ws.onopen = () => {
    send("client.action.interaction_start");
    const node = new AudioWorkletNode(context, "mic");
    let held: number[] = [];
    node.port.onmessage = ({ data }: MessageEvent<Float32Array>) => {
      held.push(...data);
      if (held.length < RATE / 10) return; // a tenth of a second at a time
      send("client.media.audio_chunk", { audio_base64: base64(toPcm(Float32Array.from(held))), format: "audio/wav", sample_rate: RATE });
      held = [];
    };
    context.createMediaStreamSource(mic).connect(node);
    onState("live");
  };
  ws.onmessage = ({ data }) => {
    if (over) return;
    const m = JSON.parse(String(data)) as { type: string; event_id?: number; role?: string; content?: string; audio_base64?: string; sample_rate?: number };
    if (m.type === "server.system.ping") send("client.system.pong", { event_id: m.event_id });
    else if (m.type === "server.event.transcription" && m.content) onLine({ who: m.role === "user" ? "you" : "agent", text: m.content });
    else if (m.type === "server.event.user_interrupt") quiet();
    else if (m.type === "server.action.interaction_end") stop();
    else if (m.type === "server.media.audio_chunk" && m.audio_base64) {
      const bytes = Uint8Array.from(atob(m.audio_base64), (c) => c.charCodeAt(0));
      const pcm = new Int16Array(bytes.buffer, 0, bytes.length >> 1);
      if (!pcm.length) return;
      const buffer = context.createBuffer(1, pcm.length, m.sample_rate ?? RATE);
      buffer.copyToChannel(Float32Array.from(pcm, (s) => s / 32_768), 0);
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      source.onended = () => playing.delete(source);
      playAt = Math.max(playAt, context.currentTime + 0.1);
      source.start(playAt);
      playAt += buffer.duration;
      playing.add(source);
    }
  };
  ws.onerror = () => onError("The call could not be connected. Try again in a moment.");
  ws.onclose = stop;
  return stop;
}
