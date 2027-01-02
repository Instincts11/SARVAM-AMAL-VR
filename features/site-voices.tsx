"use client";

import { LoaderCircle, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { LETTERS, langTag, UNVOICED, VOICED } from "@/lib/languages";

/** Every script's first letter. Press one and Sarvam translates a greeting and says it. */
export function VoiceWall() {
  const [code, setCode] = useState("");
  const [state, setState] = useState({ text: "", error: "", busy: false });
  const audio = useRef<HTMLAudioElement | null>(null);
  const turn = useRef(0);
  useEffect(() => () => { turn.current = -1; audio.current?.pause(); }, []);
  const play = async (c: string) => {
    const mine = ++turn.current;
    audio.current?.pause();
    setCode(c);
    setState({ text: "", error: "", busy: true });
    try {
      const { text } = await api.get<{ text: string }>(`/public/demo/${c}`);
      if (mine !== turn.current) return;
      setState({ text, error: "", busy: true });
      const sound = await api.get<Blob>(`/public/demo/${c}/audio`);
      if (mine !== turn.current) return;
      audio.current = new Audio(URL.createObjectURL(sound));
      await audio.current.play();
      setState({ text, error: "", busy: false });
    } catch (e) {
      if (mine === turn.current) setState((s) => ({ ...s, error: (e as Error).message, busy: false }));
    }
  };
  return (
    <div>
      <ul className="grid grid-cols-3 border-t border-l border-line sm:grid-cols-4 lg:grid-cols-6">
        {VOICED.map(([c, name, en], i) => (
          <li key={c} className="@container min-w-0 border-r border-b border-line">
            <button lang={langTag(c)} aria-label={`Hear ${en}`} aria-pressed={code === c} onClick={() => void play(c)} className="group relative flex aspect-[4/5] w-full lg:aspect-auto lg:h-[11rem] flex-col justify-between overflow-hidden p-3 text-left transition-colors duration-200 hover:bg-coal aria-pressed:bg-volt aria-pressed:text-obsidian sm:p-5 lg:p-4">
              <span aria-hidden className="grid flex-1 place-items-center leading-none font-medium transition-transform duration-300 group-hover:-translate-y-1" style={{ fontSize: `min(${c === "ml-IN" ? 50 : c === "ta-IN" ? 56 : 66}cqw, 6rem)` }}>{LETTERS[i]}</span>
              <span className="flex items-center justify-between text-base font-medium text-muted group-hover:text-chalk group-aria-pressed:text-obsidian sm:text-lg">{name}<Volume2 aria-hidden className="hidden size-5 opacity-0 transition-opacity group-hover:opacity-100 group-aria-pressed:opacity-100 sm:block" /></span>
            </button>
          </li>
        ))}
        <li className="hidden border-r border-b border-line lg:block"><p className="flex h-full items-end p-5 text-muted">Press a letter to hear a greeting.</p></li>
      </ul>
      <div className="flex min-h-56 flex-col justify-center py-10 lg:-mb-12 lg:min-h-[7.4rem] lg:justify-start lg:pt-4 lg:pb-0" aria-live="polite">
        {!code ? <p className="text-xl leading-relaxed text-muted">Twelve more can be typed, spoken to and translated, and wait only for a voice: {UNVOICED.map(([c, n], i) => <span key={c}>{i > 0 && ", "}<bdi lang={langTag(c)} className="text-soft">{n}</bdi></span>)}.</p> : <>
          <p lang={langTag(code)} className="hy !leading-[1.5]">{state.text || "…"}</p>
          {state.error ? <p className="mt-3 text-lg text-warn">{state.error}</p> : <p className="mt-3 flex items-center gap-2 text-lg text-muted">{state.busy && <LoaderCircle className="size-5 animate-spin" />}{state.busy ? (state.text ? "Bulbul is getting ready to speak" : "Mayura is translating") : "Translated by Mayura, spoken by Bulbul"}</p>}
        </>}
      </div>
    </div>
  );
}

/** Real Mayura output for one sentence, recorded on 29 December 2026. */
const STYLES = [
  { name: "Everyday", note: "How people talk. English words are borrowed, and written in your own script.", say: { ml: "എന്റെ പ്ലാൻ ഇതാണ്. താങ്കൾ അപ്പ്രൂവ് ചെയ്യുന്നത് വരെ ഒന്നും നടക്കില്ല.", hi: "मेरा प्लान ये रहा। जब तक आप अप्रूव नहीं करते, कुछ नहीं होता।", ta: "இதோ என்னோட பிளான். நீங்க அப்ரூவ் பண்ணாத வரைக்கும் எதுவும் நடக்காது.", bn: "আমার প্ল্যানটা হলো। আপনি অ্যাপ্রুভ না করলে কিছুই হবে না।" } },
  { name: "Formal", note: "For an office, a school or an elder. Documents always use this style.", say: { ml: "ഇതാ എന്റെ പദ്ധതി. നിങ്ങൾ അത് അംഗീകരിക്കുന്നതുവരെ ഒന്നും സംഭവിക്കുന്നില്ല.", hi: "यह रही मेरी योजना। जब तक आप इसे स्वीकार नहीं करते तब तक कुछ नहीं होता।", ta: "இதோ எனது திட்டம். நீங்கள் அதை ஒப்புக்கொள்ளும் வரை எதுவும் நடக்காது.", bn: "এই যে আমার পরিকল্পনা। আপনি অনুমোদন না দেওয়া পর্যন্ত কিছুই ঘটে না।" } },
  { name: "Mixed", note: "The way many of us text. English words stay in English letters.", say: { ml: "എന്റെ plan ഇതാണ്. താങ്കൾ approve ചെയ്യുന്നത് വരെ ഒന്നും നടക്കില്ല.", hi: "मेरा plan ये रहा। जब तक आप approve नहीं करते, कुछ भी नहीं होता।", ta: "இதோ என்னோட plan. நீங்க approve பண்ணாத வரைக்கும் எதுவும் நடக்காது.", bn: "আমার plan-টা হলো। আপনি approve না করলে কিছুই হবে না।" } },
] as const;
const PICK = [["ml", "മലയാളം", "Malayalam"], ["hi", "हिन्दी", "Hindi"], ["ta", "தமிழ்", "Tamil"], ["bn", "বাংলা", "Bengali"]] as const;

export function Registers() {
  const [l, setL] = useState<(typeof PICK)[number][0]>("ml");
  return (
    <div>
      <div role="group" aria-label="Language of the example" className="flex flex-wrap gap-2">{PICK.map(([c, n, en]) => <button key={c} lang={c} aria-label={en} aria-pressed={l === c} onClick={() => setL(c)} className="min-h-12 rounded-full border border-obsidian/40 px-5 text-lg font-semibold transition-colors hover:border-obsidian aria-pressed:bg-obsidian aria-pressed:text-chalk">{n}</button>)}</div>
      <ul className="mt-10 border-b border-rule lg:mt-6">{STYLES.map((s) => (
        <li key={s.name} className="grid gap-x-12 gap-y-4 border-t border-rule py-9 lg:grid-cols-12 lg:items-center lg:py-3"><div className="lg:col-span-4"><h3 className="text-2xl font-semibold tracking-tight">{s.name}</h3><p className="mt-1 max-w-xs text-dim">{s.note}</p></div><p key={l} lang={l} className="rise min-w-0 text-[1.6rem] leading-[1.5] font-semibold sm:text-4xl sm:leading-[1.5] lg:col-span-8 lg:text-[1.85rem]">{s.say[l]}</p></li>
      ))}</ul>
    </div>
  );
}
