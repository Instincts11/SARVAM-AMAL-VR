"use client";

import { useEffect, useRef } from "react";

const LINES = 46;
const smooth = (t: number, a: number, b: number) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };

/**
 * The product as one picture. On the left, a voice: bundled, restless lines. Moving right they part,
 * calm down and become the evenly ruled lines of a page. The pointer stirs the voice.
 */
export function Strands({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const g = canvas.getContext("2d");
    if (!g) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, frame = 0, seen = false, px = -1, stir = 0;
    const draw = (ms: number) => {
      const time = ms / 1000;
      stir *= 0.96;
      g.clearRect(0, 0, w, h);
      const step = Math.max(5, w / 260);
      for (let i = 0; i < LINES; i++) {
        const k = i / (LINES - 1) - 0.5;
        const bright = i % 9 === 4;
        g.beginPath();
        for (let x = 0; x <= w + step; x += step) {
          const t = x / w;
          const order = smooth(t, 0.3, 0.82);
          const spread = h * (0.1 + 0.86 * order);
          // Speech comes in bursts, not in one steady tone.
          const burst = 0.45 + 0.55 * Math.sin(t * 9 - time * 1.1) * Math.sin(t * 23 + time * 0.7);
          const near = px < 0 ? 0 : Math.exp(-(((x - px) / 130) ** 2)) * stir;
          const amp = h * (0.3 * (1 - order) * smooth(t, -0.12, 0.16) * Math.abs(burst) + 0.1 * near * (1 - order * 0.6));
          const y = h / 2 + k * spread
            + amp * (Math.sin(t * 34 + k * 5 - time * 2.1) * 0.62 + Math.sin(t * 61 - k * 8 + time * 1.4) * 0.38);
          if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.strokeStyle = bright ? "#d5ff36" : "rgb(245 245 237 / 0.3)";
        g.lineWidth = bright ? 1.6 : 1;
        g.stroke();
      }
    };
    const loop = (ms: number) => { draw(ms); frame = seen && !document.hidden ? requestAnimationFrame(loop) : 0; };
    const wake = () => { if (!still && seen && !frame) frame = requestAnimationFrame(loop); };
    const size = new ResizeObserver(() => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(still ? 2400 : performance.now());
    });
    const view = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); });
    const move = (e: PointerEvent) => { px = e.clientX - canvas.getBoundingClientRect().left; stir = Math.min(1, stir + 0.09); };
    size.observe(canvas);
    view.observe(canvas);
    canvas.parentElement!.addEventListener("pointermove", move);
    document.addEventListener("visibilitychange", wake);
    const parent = canvas.parentElement!;
    return () => { cancelAnimationFrame(frame); frame = 0; seen = false; size.disconnect(); view.disconnect(); parent.removeEventListener("pointermove", move); document.removeEventListener("visibilitychange", wake); };
  }, []);
  return <canvas ref={ref} aria-hidden className={`block size-full ${className}`} />;
}
