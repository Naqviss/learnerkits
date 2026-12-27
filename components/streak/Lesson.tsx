"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { AppIcon } from "@/components/app/AppIcon";
import type { Question } from "@/lib/streak/questions";
import type { SubjectSlug } from "@/lib/subjects/catalog";
import { Emoji } from "./Emoji";
import { Mascot, type MascotMood } from "./Mascot";
import styles from "./lesson.module.css";

const asks = ["Hmm… what do you reckon?", "Easy one? No pressure.", "Brain, assemble!", "I believe in you. Mostly.", "Take your time. I brought snacks.", "Ooh, a juicy one!", "Don't look at me, I'm just the face."];
const cheers = ["Nailed it!", "Big brain energy!", "You absolute legend!", "Too easy for you!", "Science approves!", "Show-off. Love it."];
const oops = ["Oof. So close!", "Plot twist!", "The answer was hiding.", "Even Einstein had Mondays.", "Nope, but nice try!"];
const pick = (list: string[], n: number) => list[n % list.length];

/** One lesson. A wrong answer comes back at the end until it is answered correctly. */
export function Lesson({ title, subject, questions, onFinish, onClose }: { title: string; subject: SubjectSlug; questions: Question[]; onFinish: (missed: string[]) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [queue, setQueue] = useState(questions);
  const [picked, setPicked] = useState<string | null>(null);
  const [missed, setMissed] = useState<string[]>([]);
  const [turn, setTurn] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  useEffect(() => { dialog.current?.showModal(); }, []);
  const q = queue[0], finished = !q;
  const right = picked !== null && picked === q?.answer;
  const solved = questions.length - new Set(queue.map((x) => x.id)).size + (right ? 1 : 0);
  const quit = () => { if (finished || window.confirm("Leave this lesson? It will not count.")) onClose(); };

  function choose(option: string) {
    setPicked(option);
    if (option === q.answer) { setCombo(combo + 1); setBestCombo(Math.max(bestCombo, combo + 1)); }
    else { setCombo(0); setMissed((m) => m.includes(q.id) ? m : [...m, q.id]); }
  }
  function next() {
    const rest = right ? queue.slice(1) : [...queue.slice(1), q];
    setPicked(null);
    setTurn(turn + 1);
    setQueue(rest);
    // Saved as soon as the last question is solved, so closing the celebration loses nothing.
    if (!rest.length) onFinish(missed);
  }

  const mascot: MascotMood = picked === null ? "thinking" : right ? (combo >= 3 ? "starstruck" : "cool") : "crying";
  const line = picked === null ? pick(asks, turn) : right ? pick(cheers, turn) : pick(oops, turn);
  const first = questions.length - missed.length;

  return <dialog ref={dialog} className={`${styles.lesson} subject-${subject}`} aria-label={`${title} lesson`} onCancel={(e) => { e.preventDefault(); quit(); }}>
    {finished ? <div className={styles.finish}>
      <div className={styles.confetti} aria-hidden="true">{Array.from({ length: 28 }, (_, i) => <i key={i} style={{ "--x": `${(i * 37) % 100}%`, "--d": `${(i % 7) * 0.22}s`, "--c": ["#f97316", "#22c55e", "#4b68e9", "#ec4899", "#facc15"][i % 5] } as CSSProperties} />)}</div>
      <span className={styles.trophy}><Mascot mood={missed.length ? "party" : "champion"} size={170} /></span>
      <h2>{missed.length === 0 ? "Flawless!" : missed.length <= 3 ? "Brilliant work!" : "You did it!"}</h2>
      <p>{missed.length === 0 ? "Not a single slip. Are you secretly a textbook?" : missed.length <= 3 ? "Your flame is doing a little dance." : "Every mistake is now a tiny bit of brain muscle."}</p>
      <dl className={styles.stats}>
        <div><dt>First try</dt><dd>{first}/{questions.length}</dd></div>
        <div><dt>XP earned</dt><dd>+{first * 10 + missed.length * 2}</dd></div>
        <div><dt>Best combo</dt><dd><Emoji name="flame" size={22} />{bestCombo}</dd></div>
      </dl>
      <button type="button" className={styles.next} onClick={onClose}>Keep my flame</button>
    </div> : <>
      <header>
        <button type="button" aria-label="Leave lesson" onClick={quit}><AppIcon name="close" /></button>
        <progress value={solved} max={questions.length} aria-label="Lesson progress" />
        <span className={`${styles.combo} ${combo >= 2 ? styles.hot : ""}`} aria-label={`${combo} in a row`}><Emoji name={combo ? "flame" : "coldflame"} size={24} />{combo}</span>
      </header>
      <div className={styles.buddy}>
        <span key={`${turn}-${mascot}`} className={picked !== null && !right ? styles.shake : styles.pop}><Mascot mood={mascot} size={96} /></span>
        <p key={line}>{line}</p>
      </div>
      <div key={turn} className={styles.question}>
        <small>{title}</small>
        <h2>{q.prompt}</h2>
      </div>
      <div key={`options-${turn}`} className={styles.options}>
        {q.options.map((option, i) => <button key={option} type="button" disabled={picked !== null} style={{ "--i": i } as CSSProperties}
          className={picked === null ? "" : option === q.answer ? styles.right : option === picked ? styles.wrong : styles.faded}
          onClick={() => choose(option)}>
          <b aria-hidden="true">{picked !== null && option === q.answer ? "✓" : picked === option ? "✕" : "ABCD"[i]}</b><span>{option}</span>
        </button>)}
      </div>
      <div className={`${styles.verdict} ${picked === null ? "" : right ? styles.good : styles.bad}`} role="status">
        {picked !== null && <>
          <strong>{right ? (combo >= 3 ? `${combo} in a row!` : "Correct!") : "Not quite. It'll be back!"}</strong>
          <span>{q.explain}</span>
          <button type="button" className={styles.next} onClick={next}>Continue</button>
        </>}
      </div>
    </>}
  </dialog>;
}
