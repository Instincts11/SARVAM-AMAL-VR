import Image, { type StaticImageData } from "next/image";

/** A photograph of the running product, never a drawing. `alt` says what is on the screen; `note` says why it matters. */
export function Shot({ src, alt, note, className = "" }: { src: StaticImageData; alt: string; note: string; className?: string }) {
  return (
    <figure className={`w-full min-w-0 ${className}`} style={{ maxWidth: `calc(35rem * ${src.width / src.height})` }}>
      <div className="narrow:-mx-2 overflow-hidden rounded-xl border border-edge bg-obsidian shadow-[0_40px_90px_-50px_rgb(0_0_0/0.9)] sm:rounded-2xl"><Image src={src} alt={alt} placeholder="blur" sizes="(min-width: 1024px) 64vw, 94vw" className="h-auto w-full max-sm:w-[170%] max-sm:max-w-none" /></div>
      <figcaption className="mt-4 max-w-3xl text-lg text-dim">{note}</figcaption>
    </figure>
  );
}
