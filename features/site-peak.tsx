"use client";

import { useEffect, useRef } from "react";

const ROWS = 150;
/** Never drawn with fewer points than this. A smaller picture is the same picture scaled down, without stripes. */
const FINE = 742;

const rand = (x: number, z: number) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t * t * (3 - 2 * t);
/** Smooth noise, folded so that it forms sharp crests like worn rock. 0 to 1. */
function crest(x: number, z: number) {
  const i = Math.floor(x), k = Math.floor(z);
  const n = mix(mix(rand(i, k), rand(i + 1, k), x - i), mix(rand(i, k + 1), rand(i + 1, k + 1), x - i), z - k);
  return 1 - Math.abs(n * 2 - 1);
}

/** Summits as [across, depth from the front, height, width]. */
const SUMMITS = [[0.36, 0.72, 1, 0.42], [0.47, 0.3, 0.52, 0.34], [0.05, 0.5, 0.46, 0.2], [0.62, 0.62, 0.44, 0.3], [0.2, 0.22, 0.3, 0.24], [0.8, 0.45, 0.2, 0.26]] as const;

function rock(x: number, z: number) {
  let top = 0;
  for (const [cx, cz, tall, wide] of SUMMITS) {
    const away = Math.hypot((x - cx) / wide, (z - cz) / 0.62);
    top = Math.max(top, tall * Math.max(0, 1 - away) ** 1.08);
  }
  const rough = crest(x * 9, z * 5) * 0.55 + crest(x * 21 + 7, z * 11) * 0.28 + crest(x * 47, z * 23) * 0.17;
  return top * (0.8 + 0.2 * rough) + (rough - 0.5) * 0.09 * Math.min(1, top * 4);
}

/** A mountain in points of light. Near ridges hide what is behind them, and every ridge line catches the light. */
export function Peak({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const g = canvas.getContext("2d");
    if (!g) return;
    const draw = () => {
      const wide = canvas.clientWidth, tall = canvas.clientHeight, dpr = 2; // always drawn sharp, so that zooming or scaling the window adds no stripes
      if (!wide || !tall) return;
      const w = Math.max(wide, FINE), h = tall * w / wide;
      canvas.width = w * dpr; canvas.height = h * dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const gap = Math.max(1.5, w / 460), dot = Math.max(1, w / 620);
      for (let x = 0; x < w; x += gap) {
        // From the front to the back, keep only what stands above everything nearer.
        const u = x / w, sink = Math.max(0, (u - 0.62) / 0.38) ** 2 * h * 0.34;
        const seen: { y: number; z: number }[] = [];
        let line = h + 1;
        for (let r = 0; r < ROWS; r++) {
          const z = r / (ROWS - 1);
          const y = h * (1.04 - z * 0.3) - rock(u, z) * h * 0.72 + sink;
          if (y < line) { seen.push({ y, z }); line = y; }
        }
        // A ridge is where the ground behind is hidden. The more it hides, the brighter it is.
        let ridge = 0, shine = 1, drawn = -9;
        for (let i = seen.length - 1; i >= 0; i--) {
          const { y, z } = seen[i];
          const hidden = i === seen.length - 1 ? 1 : Math.min(1, Math.max(0, (seen[i + 1].z - z - 0.03) / 0.16));
          const left = shine * Math.exp((ridge - y) / (h * 0.055));
          if (hidden > left) { ridge = y; shine = hidden; }
          if (y - drawn < gap * 1.15 && hidden < 0.5) continue;
          drawn = y;
          const glow = Math.max(hidden, left);
          g.globalAlpha = Math.min(1, (0.13 + 0.87 * glow) * (0.35 + 0.65 * Math.min(1, (h - y) / (h * 0.3))) * Math.min(1, z / 0.2 + 0.05));
          g.fillStyle = glow > 0.9 ? "#e4ff7a" : "#d5ff36";
          g.fillRect(x, y, dot, dot);
        }
      }
    };
    const size = new ResizeObserver(draw);
    size.observe(canvas);
    return () => size.disconnect();
  }, []);
  return <canvas ref={ref} aria-hidden className={`pointer-events-none block ${className}`} />;
}
