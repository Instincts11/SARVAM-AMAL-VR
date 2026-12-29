import { BriefcaseBusiness, ChartNoAxesColumn, GraduationCap, Laptop, Lightbulb, Sprout, Store } from "lucide-react";

const LIME = "#d5ff36";
/** Seven stops on the sun's path, in the order of the day: farmer to student. */
const STOPS = [Sprout, Store, BriefcaseBusiness, Laptop, ChartNoAxesColumn, Lightbulb, GraduationCap].map((Icon, i) => {
  const a = Math.PI * (0.93 - i * 0.1433);
  return { Icon, x: Math.round(390 + 335 * Math.cos(a)), y: Math.round(372 - 318 * Math.sin(a)) };
});
const STARS = [[610, 60], [668, 118], [722, 40], [746, 170], [566, 26], [700, 210], [640, 176]];

function Windows({ x, y, cols, rows, lit }: { x: number; y: number; cols: number; rows: number; lit: number[] }) {
  return <>{Array.from({ length: cols * rows }, (_, i) => <rect key={i} x={x + (i % cols) * 17} y={y + Math.floor(i / cols) * 21} width="9" height="12" rx="1.5" fill={lit.includes(i) ? LIME : "#383d22"} />)}</>;
}
function Palm({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill="none" stroke="#7f9a1e" strokeWidth="4" strokeLinecap="round">
      <path d="M0 0C4-34 2-62 10-92" strokeWidth="5" /><path d="M10-92C-4-108-24-106-36-90M10-92C-2-116-18-124-32-120M10-92C12-114 24-126 42-124M10-92C26-106 46-102 54-86M10-92C2-84-14-76-18-62M10-92C22-84 32-74 34-60" />
    </g>
  );
}

/** One day in one small town. It stands on the timeline below it. */
export function DayArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 780 470" className={className} role="img" aria-label="A small town under a large lime sun: a field, a shop, offices, a school and a house. Seven signs along the path of the sun stand for the seven people.">
      <defs>
        <radialGradient id="day-halo"><stop offset="0" stopColor={LIME} stopOpacity=".42" /><stop offset="1" stopColor={LIME} stopOpacity="0" /></radialGradient>
        <linearGradient id="day-sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#eaff8f" /><stop offset=".45" stopColor={LIME} /><stop offset="1" stopColor="#6f8c00" /></linearGradient>
        <linearGradient id="day-far" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4a5a10" /><stop offset="1" stopColor="#1a1d10" /></linearGradient>
        <linearGradient id="day-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2b2f1c" /><stop offset="1" stopColor="#14160f" /></linearGradient>
        <linearGradient id="day-field" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5f7a06" /><stop offset="1" stopColor="#222b04" /></linearGradient>
        <linearGradient id="day-edge"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".09" stopColor="#fff" /><stop offset=".93" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <mask id="day-fade"><rect width="780" height="470" fill="url(#day-edge)" /></mask>
        <mask id="day-slits"><rect width="780" height="470" fill="#fff" />{[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x="200" y={246 + i * 22} width="400" height={2.5 + i * 1.7} fill="#000" />)}</mask>
        <clipPath id="day-plot"><path d="M0 470V404Q120 372 262 412L300 470z" /></clipPath>
      </defs>

      <ellipse cx="390" cy="236" rx="390" ry="236" fill="url(#day-halo)" />
      <g fill={LIME}>{STARS.map(([x, y], i) => <circle key={x} cx={x} cy={y} r={i % 2 ? 1.3 : 2} opacity={i % 2 ? 0.6 : 0.95} />)}</g>
      <circle cx="390" cy="232" r="138" fill="url(#day-sun)" mask="url(#day-slits)" />

      <g mask="url(#day-fade)">
        <path d="M0 470V372Q90 318 190 356T372 340 560 352 690 322 780 350V470z" fill="url(#day-far)" />
        <Palm x={318} y={420} s={0.86} /><Palm x={650} y={418} s={0.98} /><Palm x={92} y={412} s={0.72} />

        <g stroke={LIME} strokeWidth="1.4" fill="url(#day-wall)">
          {/* offices */}
          <path d="M414 470V246h74v224z" /><path d="M488 470V292h62v178z" /><path d="M451 246v-30" fill="none" />
          {/* school */}
          <path d="M556 470v-86h118v86z" /><path d="M548 384l67-42 67 42z" /><path d="M615 342v-44" fill="none" /><path d="M615 299l30 9-30 9z" fill={LIME} />
          {/* house */}
          <path d="M700 470v-62h76v62z" /><path d="M690 410l48-38 48 38z" />
          {/* shop */}
          <path d="M262 470v-96h140v96z" /><path d="M276 374v-24h112v24z" />
        </g>
        <Windows x={426} y={262} cols={3} rows={9} lit={[1, 5, 6, 10, 14, 15, 19, 23, 24]} />
        <Windows x={499} y={308} cols={3} rows={7} lit={[0, 4, 8, 11, 12, 16, 18]} />
        <circle cx="615" cy="366" r="8" fill={LIME} /><Windows x={570} y={400} cols={2} rows={2} lit={[0, 1, 3]} /><Windows x={634} y={400} cols={2} rows={2} lit={[0, 2, 3]} /><path d="M606 470v-34a9 9 0 0 1 18 0v34z" fill={LIME} />
        <rect x="712" y="424" width="20" height="18" rx="2" fill={LIME} /><path d="M746 470v-40h18v40z" fill="#4a5a10" />
        {/* the shop front: awning, window and door */}
        {[0, 1, 2, 3, 4, 5, 6].map((i) => <path key={i} d={`M${256 + i * 21.7} 382h21.7v16a10.85 10.85 0 0 1-21.7 0z`} fill={i % 2 ? "#f5f5ed" : LIME} />)}
        <text x="332" y="368" textAnchor="middle" fill={LIME} fontSize="15" fontWeight="700" letterSpacing="1.5">OPEN</text>
        <rect x="274" y="420" width="70" height="36" rx="2" fill="#d5ff36" opacity=".9" /><path d="M286 456v-14h12v14zM304 456v-22h12v22zM322 456v-10h12v10z" fill="#10110e" /><path d="M358 470v-50h30v50z" fill="#4a5a10" /><circle cx="382" cy="446" r="2" fill={LIME} />
        {/* the field */}
        <path d="M0 470V404Q120 372 262 412L300 470z" fill="url(#day-field)" />
        <g clipPath="url(#day-plot)" stroke={LIME} strokeOpacity=".75" strokeWidth="1.6" fill="none">{Array.from({ length: 15 }, (_, i) => <path key={i} d={`M${132 + (i - 7) * 7} 384Q${132 + (i - 7) * 17} 420 ${132 + (i - 7) * 44} 474`} />)}</g>
        <g fill="#eaff8f" stroke="#eaff8f" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{[[70, 440], [118, 452], [168, 438], [214, 454], [138, 420]].map(([x, y]) => <path key={x} d={`M${x} ${y}v-11q-11 1-13-10q12-1 13 10q1-11 13-10q-2 11-13 10`} />)}</g>
      </g>

      <path d="M55 372A335 318 0 0 1 725 372" fill="none" stroke={LIME} strokeWidth="1.5" strokeDasharray="2 8" strokeLinecap="round" opacity=".8" />
      {STOPS.map(({ Icon, x, y }) => <g key={x}><circle cx={x} cy={y} r="22" fill="#10110e" stroke={LIME} strokeWidth="1.6" /><Icon x={x - 11} y={y - 11} width={22} height={22} color={LIME} strokeWidth={1.8} /></g>)}
    </svg>
  );
}
