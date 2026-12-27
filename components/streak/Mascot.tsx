import { useId, type ReactNode } from "react";

// Sparky, LearnerKits' own flame character. One body, a different face and pose for each mood.
export type MascotMood = "hello" | "waiting" | "cool" | "crying" | "thinking" | "starstruck" | "party" | "champion";

const ink = "#3b1d0e";
const stroke = { fill: "none", stroke: ink, strokeWidth: 4, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const star = (x: number, y: number, r: number) => Array.from({ length: 10 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / 5, len = i % 2 ? r * 0.48 : r;
  return `${(x + Math.cos(a) * len).toFixed(1)},${(y + Math.sin(a) * len).toFixed(1)}`;
}).join(" ");

/** Two big eyes; dx/dy move the pupils so Sparky can look somewhere. */
const eyes = (dx = 0, dy = 0) => <>
  {[45, 75].map((x) => <g key={x}>
    <ellipse cx={x} cy="66" rx="12.5" ry="14.5" fill="#fff" />
    <circle cx={x + dx} cy={67 + dy} r="7" fill={ink} />
    <circle cx={x + dx + 2.5} cy={64 + dy} r="2.5" fill="#fff" />
  </g>)}
</>;
const openMouth = (y: number) => <><path d={`M44 ${y}h32c-1 11-8 16-16 16s-15-5-16-16z`} fill={ink} /><path d={`M52 ${y + 12}q8-7 16 0-8 6-16 0z`} fill="#ff6f7d" /></>;

const faces: Record<MascotMood, ReactNode> = {
  hello: <>{eyes()}{openMouth(84)}</>,
  champion: <>{eyes(0, -2)}{openMouth(84)}</>,
  party: <><path d="M35 68q10-13 20 0M65 68q10-13 20 0" {...stroke} />{openMouth(80)}</>,
  waiting: <>{eyes(5, 2)}<path d="M33 57h25M62 57h25" stroke="#f9852b" strokeWidth="7" /><path d="M34 56h22M64 56h22" {...stroke} /><path d="M50 91q10-5 20 0" {...stroke} /></>,
  thinking: <>{eyes(3, -5)}<path d="M33 47q10-7 22-2M67 52q9-2 18 1" {...stroke} /><path d="M52 90q9 2 17-4" {...stroke} /></>,
  starstruck: <><polygon points={star(44, 66, 15)} fill="#fff" stroke="#e5484d" strokeWidth="3" /><polygon points={star(76, 66, 15)} fill="#fff" stroke="#e5484d" strokeWidth="3" />{openMouth(85)}</>,
  cool: <>
    <path d="M24 62h72" stroke="#161c33" strokeWidth="5" strokeLinecap="round" />
    <path d="M30 60h27v9q-2 12-14 12t-13-13zM63 60h27v8q-1 13-13 13t-14-12z" fill="#161c33" />
    <path d="M36 66l9-3M69 66l9-3" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
    <path d="M47 89q15 11 29-4" {...stroke} />
  </>,
  crying: <>
    <path d="M32 55q11-1 20-9M88 55q-11-1-20-9" {...stroke} />
    <path d="M35 68q10-10 20 0M65 68q10-10 20 0" {...stroke} />
    <path d="M38 72q-9 17-6 31 11 2 14-4-5-13-1-27zM82 72q9 17 6 31-11 2-14-4 5-13 1-27z" fill="#59c2ff" />
    <path d="M49 96q2-15 11-15t11 15q-11-6-22 0z" fill={ink} />
  </>,
};

export function Mascot({ mood, size = 96, className }: { mood: MascotMood; size?: number; className?: string }) {
  const id = useId();
  const sad = mood === "crying";
  // A missed streak leaves Sparky cold and grey-blue.
  const [top, bottom, belly, limb] = sad ? ["#b9c4dd", "#7f8db3", "#d9dfee", "#7f8db3"] : ["#ffb02e", "#f4511e", "#ffd54a", "#f4511e"];
  const arm = (d: string) => <path d={d} fill="none" stroke={limb} strokeWidth="9" strokeLinecap="round" />;
  return <svg aria-hidden="true" className={className} width={size} height={size} viewBox="0 0 120 130">
    <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={top} /><stop offset="1" stopColor={bottom} /></linearGradient></defs>
    <ellipse cx="60" cy="125" rx="32" ry="4" fill="#000" opacity=".12" />
    <ellipse cx="45" cy="119" rx="12" ry="6" fill={limb} /><ellipse cx="75" cy="119" rx="12" ry="6" fill={limb} />
    {mood === "hello" ? <>{arm("M20 86q-12 6-9 17")}{arm("M100 76q17-7 14-27")}</>
      : mood === "party" || mood === "starstruck" ? <>{arm("M20 76q-17-7-13-27")}{arm("M100 76q17-7 13-27")}</>
      : mood === "thinking" ? <>{arm("M20 86q-12 6-9 17")}</>
      : mood === "cool" || mood === "champion" ? <>{arm("M20 86q-12 6-9 17")}</>
      : <>{arm("M20 86q-12 6-9 17")}{arm("M100 86q12 6 9 17")}</>}
    {/* body: a flame with a curl on top */}
    <path d="M66 4c-2 15 8 21 20 32 12 11 20 24 20 42 0 27-20 42-46 42S14 105 14 78c0-15 7-27 17-35-1 8 2 13 8 15-3-20 8-42 27-54z" fill={`url(#${id})`} />
    <ellipse cx="60" cy="90" rx="33" ry="27" fill={belly} opacity=".9" />
    <ellipse cx="88" cy="52" rx="5" ry="10" transform="rotate(-35 88 52)" fill="#fff" opacity=".35" />
    {faces[mood]}
    {!sad && <><ellipse cx="29" cy="84" rx="6" ry="4" fill="#ff5d6c" opacity=".55" /><ellipse cx="91" cy="84" rx="6" ry="4" fill="#ff5d6c" opacity=".55" /></>}
    {mood === "thinking" && <><path d="M101 100q-6 14-32 5" fill="none" stroke={limb} strokeWidth="9" strokeLinecap="round" /><circle cx="68" cy="103" r="7" fill={limb} /></>}
    {(mood === "cool" || mood === "champion") && <>{arm("M100 90q14 0 13-16")}</>}
    {mood === "cool" && <path d="M113 76v-14" stroke={limb} strokeWidth="7" strokeLinecap="round" />}
    {mood === "champion" && <g>
      <path d="M100 46h20v8q0 13-10 14-10-1-10-14z" fill="#ffd43b" stroke="#c88a04" strokeWidth="2.5" />
      <path d="M110 68v7M103 76h14" stroke="#c88a04" strokeWidth="4" strokeLinecap="round" />
    </g>}
    {mood === "party" && <>
      <path d="M36 40L50 4l20 28z" fill="#4b68e9" /><path d="M42 26l22-3M39 34l27-5" stroke="#ffd43b" strokeWidth="4" /><circle cx="50" cy="5" r="6" fill="#ec4899" />
      <circle cx="12" cy="30" r="4" fill="#22c55e" /><circle cx="108" cy="24" r="4" fill="#ec4899" /><circle cx="16" cy="12" r="3" fill="#4b68e9" />
    </>}
    {mood === "waiting" && <g fill="none" stroke="#8a93b8" strokeWidth="3" strokeLinecap="round"><path d="M9 122l-7 3M20 127l-4 3" /></g>}
  </svg>;
}
