import { usePreviewStep } from "./usePreviewStep";
import type { SubjectSlug } from "@/lib/subjects/catalog";
import styles from "./home.module.css";

type PreviewSubject = Exclude<SubjectSlug, "space">;
const organs = [
  ["Brain", "Coordinates movement and processes signals."],
  ["Heart", "Pumps blood through the body."],
  ["Airways", "Carry air through the trachea and into the bronchi."],
];
const previewControls = {
  biology: { label: "Explore organs", max: 2, initial: 1 },
  chemistry: { label: "Choose molecule", max: 1, initial: 0 },
  physics: { label: "Pendulum length", max: 4, initial: 2 },
  geography: { label: "Time elapsed", max: 5, initial: 2 },
  "environmental-science": { label: "Panels in sunlight", max: 6, initial: 4 },
  mathematics: { label: "Shaded eighths", max: 8, initial: 4 },
};

function Body({ step }: { step: number }) {
  const organ = ["brain", "heart", "airways"][step];
  return <image href={`/images/home/atlas-${organ}.webp`} width="240" height="204" />;
}

function Materials() {
  return <defs>
    <linearGradient id="alloy" x2="0" y2="1" gradientUnits="objectBoundingBox" gradientTransform="rotate(0)">
      <stop stopColor="#f1f4f2"/><stop offset=".32" stopColor="#657989"/><stop offset=".55" stopColor="#c6d6df"/><stop offset="1" stopColor="#546575"/>
    </linearGradient>
    <radialGradient id="brass" cx=".32" cy=".24" r=".8"><stop stopColor="#fffbe1"/><stop offset=".22" stopColor="#e8c887"/><stop offset=".64" stopColor="#9d7745"/><stop offset="1" stopColor="#453825"/></radialGradient>
    {Object.entries({ O: ["#ffdfd0","#d15b51","#602a31"], H: ["#ffffff","#d9e3e8","#66788c"], C: ["#c0cbd1","#627482","#283342"] }).map(([atom, colors]) =>
      <radialGradient key={atom} id={`atom-${atom}`} cx=".32" cy=".25" r=".78">
        <stop stopColor={colors[0]}/><stop offset=".52" stopColor={colors[1]}/><stop offset="1" stopColor={colors[2]}/>
      </radialGradient>)}
    <linearGradient id="mantle" x2="0" y2="1"><stop stopColor="#ffa259"/><stop offset=".45" stopColor="#b85437"/><stop offset="1" stopColor="#572f32"/></linearGradient>
    <pattern id="strata" width="42" height="16" patternUnits="userSpaceOnUse"><rect width="42" height="16" fill="#957864"/><path d="M0 3q11 4 21 1t21 -1M0 12q10 3 21 0t21 0" fill="none" stroke="#584b48" strokeWidth="2"/></pattern>
    <pattern id="cells" width="9" height="7" patternUnits="userSpaceOnUse"><rect width="9" height="7" fill="#35659a"/><path d="M0 0h9v7M0 3.5h9" stroke="#9ab1c8" strokeWidth=".55" fill="none"/></pattern>
  </defs>;
}

function Atom({ x, y, label }: { x: number; y: number; label: string }) {
  return <g><circle cx={x} cy={y} r={label === "H" ? 19 : 29} fill={`url(#atom-${label})`}/><text x={x} y={y+5} textAnchor="middle" fontSize="15" fontWeight="600" fill={label === "H" ? "#384456" : "#fff"}>{label}</text></g>;
}

function preview(subject: PreviewSubject, step: number) {
  switch (subject) {
    case "biology":
      return { title: organs[step][0], detail: organs[step][1], drawing: <Body step={step} /> };
    case "chemistry": {
      const bent = step === 0;
      return { title: bent ? "Water · H₂O" : "Carbon dioxide · CO₂", detail: bent ? "Bent · 104.5°" : "Linear · 180°", drawing: <g>
        <path d={bent ? "M65 143L120 100L175 143" : "M36 96H204 M36 104H204"} stroke="#aebfc9" fill="none" strokeWidth={bent ? 9 : 5}/>
        <Atom x={bent ? 65 : 43} y={bent ? 143 : 100} label={bent ? "H" : "O"}/><Atom x={120} y={100} label={bent ? "O" : "C"}/><Atom x={bent ? 175 : 197} y={bent ? 143 : 100} label={bent ? "H" : "O"}/>
      </g> };
    }
    case "physics": {
      const length = (step + 1) * .25;
      const period = 2 * Math.PI * Math.sqrt(length / 9.81);
      const y = 26 + length * 116;
      return { title: length.toFixed(2) + " m", detail: period.toFixed(2) + " s per swing on Earth", drawing: <g>
        <ellipse cx="112" cy="186" rx="91" ry="6" fill="#000" opacity=".3"/>
        <path d="M45 178V24Q45 18 51 18H136" fill="none" stroke="url(#alloy)" strokeWidth="8"/>
        <rect x="20" y="176" width="99" height="8" rx="3" fill="url(#alloy)"/>
        <g className={styles.swing} style={{ animationDuration: period + "s" }}>
          <path d={`M120 24V${y}`} stroke="#d5c7ab" strokeWidth="1.5"/>
          <circle cx="120" cy={y} r="12" fill="url(#brass)"/>
        </g>
        <circle cx="120" cy="24" r="4" fill="#d1dbe3"/>
      </g> };
    }
    case "geography": {
      const years = step * 5;
      const offset = years * 1.5;
      return { title: years + " million years", detail: (years * 20) + " km apart at 2 cm/year", drawing: <g>
        <path d="M0 89Q43 87 76 89T158 89T240 89V132H0Z" fill="#487d90"/>
        <path d="M0 124H240V177H0Z" fill="url(#mantle)"/>
        <path d={`M0 98l24 -8 16 4 15 -9 10 6 12 -4 L${120-offset} 102l-6 29H0Z M240 98l-19 -4 -16 -9 -12 6 -16 -3 L${120+offset} 102l6 29H240Z`} fill="url(#strata)"/>
        <path d={`M0 98l24 -8 16 4 15 -9 10 6 12 -4 L${120-offset} 102 M240 98l-19 -4 -16 -9 -12 6 -16 -3 L${120+offset} 102`} fill="none" stroke="#93a18a" strokeWidth="3"/>
        <path d="M80 78H38l9 -8m-9 8 9 8 M160 78h42l-9 -8m9 8 -9 8" fill="none" stroke="#e2f5ed" strokeWidth="3"/>
      </g> };
    }
    case "environmental-science":
      return { title: step + " of 6 panels", detail: (step * 300) + " W at 300 W per sunlit panel", drawing: <g>{Array.from({ length: 6 }, (_, i) => <g key={i} transform={`translate(${20 + i % 3 * 69} ${55 + Math.floor(i / 3) * 49}) skewX(-14)`}><path d="M8 40v9m46 -9v9" stroke="#82939f" strokeWidth="3"/><rect width="63" height="42" rx="1" fill="url(#cells)" stroke="url(#alloy)" strokeWidth="2"/><rect width="63" height="42" fill="#101d2e" opacity={i < step ? 0 : .8}/></g>)}</g> };
    case "mathematics":
      return { title: step + "/8", detail: (step * 12.5) + "% of the circle", drawing: <g transform="translate(0 22) scale(1 .82)"><ellipse cx="120" cy="108" rx="77" ry="76" fill="#423952"/>{Array.from({ length: 8 }, (_, i) => <path key={i} d="M120 100V24A76 76 0 0 1 173.74 46.26Z" transform={`rotate(${i * 45} 120 100)`} fill={i < step ? "#c7aceb" : "#414559"} stroke="#202337" strokeWidth="2"/>)}</g> };
  }
}

export function SubjectPreview({ subject, autoplay }: { subject: PreviewSubject; autoplay: boolean }) {
  const control = previewControls[subject];
  // Pendulum and solar power stay under learner control. Plate motion and fractions animate in place.
  const innerAutoplay = autoplay && subject !== "physics" && subject !== "environmental-science";
  const interval = subject === "geography" ? 120 : subject === "mathematics" ? 350 : 2000;
  const [step, setStep] = usePreviewStep(control.initial, control.max, innerAutoplay, 1, interval);
  const { title, detail, drawing } = preview(subject, step);
  return <div className={`${styles.instrument} ${subject === "physics" ? styles.noInnerMotion : ""}`}>
    <div className={styles.sky}><svg className={styles.diagram} viewBox="0 0 240 204" aria-hidden="true"><Materials />{drawing}</svg></div>
    <div className={styles.console}>
      <div className={styles.readout}><strong>{title}</strong><span>{detail}</span></div>
      {subject === "biology" || subject === "chemistry" ? <div className={styles.options} role="group" aria-label={control.label}>
        {(subject === "biology" ? organs.map(([name]) => name) : ["Water", "Carbon dioxide"]).map((name, i) =>
          <button key={name} type="button" aria-pressed={step === i} onClick={() => setStep(i)}>{name}</button>)}
      </div> : <><label htmlFor="subject-control">{control.label}</label>
      <input id="subject-control" type="range" min="0" max={control.max} value={step} aria-valuetext={title + ", " + detail} onChange={event => setStep(Number(event.target.value))} /></>}
    </div>
  </div>;
}
