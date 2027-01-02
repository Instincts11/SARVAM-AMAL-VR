"use client";

import { useEffect, useRef } from "react";

type Shape = "sides" | "sweep" | "rise";
const ROWS = 34;
/** The corner wave is never drawn with fewer points than this, only scaled down. */
const FINE = 323;

/** How high the ground stands at `x` (0 to 1). `d` is the depth, 0 at the back. */
function height(shape: Shape, x: number, d: number, t: number) {
  const roll = 0.5 + 0.3 * Math.sin(x * 7 + d * 2.6 + t * 0.35) + 0.2 * Math.sin(x * 15 - d * 4 - t * 0.25);
  if (shape === "sides") return roll * (0.12 + 0.88 * Math.abs(x * 2 - 1) ** 1.6);
  if (shape === "sweep") return roll * (0.35 + 0.65 * Math.sin(Math.PI * x));
  return x ** 1.7 * (0.85 + 0.15 * roll) + roll * 0.05;
}

/** Ground drawn in points of light. Purely decoration, and still when the visitor prefers less motion. */
export function Dunes({ shape, className = "" }: { shape: Shape; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const g = canvas.getContext("2d");
    if (!g) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, frame = 0, seen = false, last = 0;
    const draw = (ms: number) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = "#d5ff36";
      const gap = Math.max(4, w / 260);
      for (let r = 0; r < ROWS; r++) {
        const d = r / (ROWS - 1);
        const ground = h * (0.62 + 0.4 * d);
        for (let x = (r % 2) * gap * 0.5; x < w; x += gap) {
          const u = x / w;
          const up = height(shape, u, d, ms / 1000);
          g.globalAlpha = Math.min(1, (0.16 + up * 1.5) * (0.35 + 0.65 * Math.abs(Math.sin(u * 9 + d * 5))) * (1 - d * 0.35));
          const size = 1 + d;
          g.fillRect(x, ground - up * h * 0.6, size, size);
        }
      }
    };
    const loop = (ms: number) => {
      if (ms - last > 40) { draw(ms); last = ms; }
      frame = seen && !document.hidden ? requestAnimationFrame(loop) : 0;
    };
    const wake = () => { if (!still && seen && !frame) frame = requestAnimationFrame(loop); };
    const size = new ResizeObserver(() => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const zoom = shape === "rise" ? Math.max(1, FINE / (canvas.clientWidth || FINE)) : 1;
      w = canvas.clientWidth * zoom; h = canvas.clientHeight * zoom;
      canvas.width = w * dpr; canvas.height = h * dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(still ? 3000 : performance.now());
    });
    const view = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); });
    size.observe(canvas);
    view.observe(canvas);
    document.addEventListener("visibilitychange", wake);
    return () => { cancelAnimationFrame(frame); seen = false; size.disconnect(); view.disconnect(); document.removeEventListener("visibilitychange", wake); };
  }, [shape]);
  return <canvas ref={ref} aria-hidden className={`pointer-events-none block ${className}`} />;
}
