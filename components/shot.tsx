import Image, { type StaticImageData } from "next/image";

/** A photograph of the running product, never a drawing. `alt` says what is on the screen; `note` says why it matters. */
export function Shot({ src, alt, note, half = false, className = "" }: { src: StaticImageData; alt: string; note: string; half?: boolean; className?: string }) {
  return (
    <figure className={`settle min-w-0 ${className}`}>
      <div className="overflow-hidden rounded-xl border border-edge bg-obsidian shadow-[0_40px_90px_-50px_rgb(0_0_0/0.9)] sm:rounded-2xl"><Image src={src} alt={alt} placeholder="blur" sizes={half ? "(min-width: 1024px) 46vw, 94vw" : "(min-width: 1536px) 1440px, 94vw"} className="h-auto w-full max-sm:w-[170%] max-sm:max-w-none" /></div>
      <figcaption className="mt-4 max-w-2xl text-lg text-dim">{note}</figcaption>
    </figure>
  );
}
