"use client";

import { useEffect } from "react";

const PULL = 9; // higher arrives sooner

/** Can something between the pointer and the page scroll this way by itself, such as a list or a dialog? */
function scrollsInside(from: EventTarget | null, dy: number) {
  for (let e = from instanceof Element ? from : null; e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
    if (e.tagName === "DIALOG") return true;
    if (e.scrollHeight <= e.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(e).overflowY)) continue;
    if (dy < 0 ? e.scrollTop > 0 : e.scrollTop + e.clientHeight < e.scrollHeight - 1) return true;
  }
  return false;
}

/**
 * One continuous movement for the mouse wheel. The page is drawn towards a goal by a critically damped
 * spring: it starts gently, never overshoots, and a new notch bends the movement instead of restarting it.
 * On the public site the goal becomes the next whole screen as soon as the wheel rests.
 */
export function SmoothScroll() {
  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const wide = window.matchMedia("(min-width: 64rem)");
    let goal = 0, at = 0, speed = 0, last = 0, frame = 0, idle = 0;
    let start = 0; // where this turn of the wheel began
    let turning = false;

    const stop = () => { cancelAnimationFrame(frame); clearTimeout(idle); frame = 0; speed = 0; turning = false; };
    const step = (now: number) => {
      if (Math.abs(window.scrollY - at) > 3) return stop(); // something else moved the page
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      const away = at - goal, push = (speed + PULL * away) * dt, fade = Math.exp(-PULL * dt);
      at = goal + (away + push) * fade;
      speed = (speed - PULL * push) * fade;
      const there = Math.abs(at - goal) < 0.4 && Math.abs(speed) < 8;
      if (there) at = goal;
      window.scrollTo({ top: at, behavior: "instant" });
      if (there && !turning) { frame = 0; speed = 0; } else frame = requestAnimationFrame(step);
    };
    const settle = () => {
      turning = false;
      if (!wide.matches || Math.abs(goal - start) < 30) return;
      // Pages you have left stay in the document, hidden. Only look at the one on show.
      const tops = [...document.querySelectorAll<HTMLElement>(".screen")].filter((e) => e.getClientRects().length).map((e) => Math.round(e.getBoundingClientRect().top + window.scrollY));
      const next = tops.findIndex((t) => t > goal + 2);
      if (next < 1) return;
      // A screen with an open answer can be taller than the window. Let it be read to its end.
      if (goal + window.innerHeight <= tops[next] - 2) return;
      // The last part can be shorter than the window, so its top may be further than the page can go.
      goal = Math.min(document.documentElement.scrollHeight - window.innerHeight, goal > start ? tops[next] : tops[next - 1]);
    };
    const wheel = (e: WheelEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.shiftKey || calm.matches || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.deltaY || scrollsInside(e.target, e.deltaY)) return;
      const end = document.documentElement.scrollHeight - window.innerHeight;
      if (end <= 0 || document.body.style.overflow === "hidden") return;
      e.preventDefault();
      if (!frame) { at = goal = window.scrollY; last = performance.now(); speed = 0; }
      if (!turning) { start = Math.round(goal); turning = true; }
      goal = Math.max(0, Math.min(end, goal + e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? window.innerHeight : 1)));
      if (!frame) frame = requestAnimationFrame(step);
      clearTimeout(idle);
      idle = window.setTimeout(settle, 90);
    };
    window.addEventListener("wheel", wheel, { passive: false });
    for (const k of ["keydown", "pointerdown", "touchstart", "popstate"]) window.addEventListener(k, stop, { passive: true });
    return () => { stop(); window.removeEventListener("wheel", wheel); for (const k of ["keydown", "pointerdown", "touchstart", "popstate"]) window.removeEventListener(k, stop); };
  }, []);
  return null;
}
