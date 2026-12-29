import type { Metadata, Viewport } from "next";
import {
  Anek_Bangla, Anek_Devanagari, Anek_Gujarati, Anek_Gurmukhi, Anek_Kannada, Anek_Latin, Anek_Malayalam, Anek_Odia,
  Anek_Tamil, Anek_Telugu, Noto_Sans_Arabic, Noto_Sans_Meetei_Mayek, Noto_Sans_Ol_Chiki,
} from "next/font/google";
import { Providers } from "@/components/providers";
import { SmoothScroll } from "@/components/smooth-scroll";
import "./globals.css";

// Anek is one typeface drawn for every major Indian script, so no language looks like a fallback.
// Browsers download a script's file only when that script appears on the page.
const latin = Anek_Latin({ variable: "--font-anek", subsets: ["latin", "latin-ext"], axes: ["wdth"] });
const ml = Anek_Malayalam({ variable: "--font-anek-ml", subsets: ["malayalam"], axes: ["wdth"], preload: false });
const hi = Anek_Devanagari({ variable: "--font-anek-hi", subsets: ["devanagari"], axes: ["wdth"], preload: false });
const ta = Anek_Tamil({ variable: "--font-anek-ta", subsets: ["tamil"], axes: ["wdth"], preload: false });
const te = Anek_Telugu({ variable: "--font-anek-te", subsets: ["telugu"], axes: ["wdth"], preload: false });
const kn = Anek_Kannada({ variable: "--font-anek-kn", subsets: ["kannada"], axes: ["wdth"], preload: false });
const bn = Anek_Bangla({ variable: "--font-anek-bn", subsets: ["bengali"], axes: ["wdth"], preload: false });
const gu = Anek_Gujarati({ variable: "--font-anek-gu", subsets: ["gujarati"], axes: ["wdth"], preload: false });
const pa = Anek_Gurmukhi({ variable: "--font-anek-pa", subsets: ["gurmukhi"], axes: ["wdth"], preload: false });
const od = Anek_Odia({ variable: "--font-anek-od", subsets: ["oriya"], axes: ["wdth"], preload: false });
// Scripts Anek does not draw: Urdu and Kashmiri, Santali, and Manipuri.
const ur = Noto_Sans_Arabic({ variable: "--font-noto-ur", subsets: ["arabic"], preload: false });
const sat = Noto_Sans_Ol_Chiki({ variable: "--font-noto-sat", subsets: ["ol-chiki"], preload: false });
const mni = Noto_Sans_Meetei_Mayek({ variable: "--font-noto-mni", subsets: ["meetei-mayek"], preload: false });
const fonts = [latin, ml, hi, ta, te, kn, bn, gu, pa, od, ur, sat, mni].map((f) => f.variable).join(" ");

export const metadata: Metadata = {
  title: { default: "SAKSHAM: your personal AI workforce", template: "%s · SAKSHAM" },
  description:
    "Say what you need in your own language. SAKSHAM asks for what is missing, plans, does the work and checks the result.",
};
export const viewport: Viewport = { themeColor: "#10110e" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={fonts}>
      <body>
        <Providers>{children}</Providers>
        <SmoothScroll />
      </body>
    </html>
  );
}
