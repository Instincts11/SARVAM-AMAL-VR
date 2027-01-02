"use client";

import Image, { type StaticImageData } from "next/image";
import { useState } from "react";

type Item = { src: StaticImageData; alt: string; name: string; note: string };

/** Several photographs of the running product in one screen: choose a name, see its picture. */
export function ShotTabs({ title, text, items }: { title: string; text: string; items: Item[] }) {
  const [now, setNow] = useState(0);
  return (
    <div className="wrap grid items-center gap-x-14 gap-y-10 lg:grid-cols-12">
      <div className="lg:col-span-4">
        <h2 className="hx">{title}</h2>
        <p className="mt-5 text-lg text-dim">{text}</p>
        <ul className="mt-7 border-b border-rule">{items.map((x, i) => (
          <li key={x.name} className="border-t border-rule"><button aria-pressed={i === now} onClick={() => setNow(i)} className="group w-full py-3.5 text-left"><span className="flex items-center gap-3 text-xl font-semibold tracking-tight text-dim transition-colors group-hover:text-[var(--fg)] group-aria-pressed:text-hi"><span aria-hidden className="h-0.5 w-0 bg-[var(--hi)] transition-all duration-300 group-aria-pressed:w-6" />{x.name}</span>{i === now && <span className="rise mt-1.5 block text-dim">{x.note}</span>}</button></li>
        ))}</ul>
      </div>
      <div className="narrow:-mx-2 grid min-w-0 lg:col-span-8">{items.map((x, i) => (
        <div key={x.name} style={{ maxWidth: `calc(38rem * ${x.src.width / x.src.height})` }} className={`col-start-1 row-start-1 w-full self-center justify-self-end overflow-hidden rounded-xl border border-edge bg-obsidian shadow-[0_40px_90px_-50px_rgb(0_0_0/0.9)] transition-[opacity,visibility] duration-300 sm:rounded-2xl ${i === now ? "" : "invisible opacity-0"}`}><Image src={x.src} alt={x.alt} placeholder="blur" sizes="(min-width: 1024px) 64vw, 94vw" className="h-auto w-full max-sm:w-[170%] max-sm:max-w-none" /></div>
      ))}</div>
    </div>
  );
}
