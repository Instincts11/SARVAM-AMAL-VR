/** Whatever format the browser recorded, as 16 kHz mono WAV, which Content Studio accepts from every browser. */
export async function toWav(recording: Blob): Promise<Blob> {
  const context = new AudioContext();
  try {
    const heard = await context.decodeAudioData(await recording.arrayBuffer());
    const offline = new OfflineAudioContext(1, Math.ceil(heard.duration * 16_000), 16_000);
    const source = offline.createBufferSource();
    source.buffer = heard;
    source.connect(offline.destination);
    source.start();
    const samples = toPcm((await offline.startRendering()).getChannelData(0));
    const head = new DataView(new ArrayBuffer(44));
    const text = (at: number, s: string) => [...s].forEach((c, i) => head.setUint8(at + i, c.charCodeAt(0)));
    text(0, "RIFF"); head.setUint32(4, 36 + samples.byteLength, true); text(8, "WAVEfmt ");
    head.setUint32(16, 16, true); head.setUint16(20, 1, true); head.setUint16(22, 1, true);
    head.setUint32(24, 16_000, true); head.setUint32(28, 32_000, true); head.setUint16(32, 2, true); head.setUint16(34, 16, true);
    text(36, "data"); head.setUint32(40, samples.byteLength, true);
    return new Blob([head.buffer, samples.buffer as ArrayBuffer], { type: "audio/wav" });
  } finally {
    void context.close();
  }
}

export function toPcm(samples: Float32Array): Int16Array {
  return Int16Array.from(samples, (s) => Math.max(-1, Math.min(1, s)) * 32_767);
}
