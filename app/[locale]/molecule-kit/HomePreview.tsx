"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { AboutButton, HelpButton } from "@/components/app/AboutButton";
import { MoleculeViewer } from "@/components/seo/MoleculeViewer";
import { BuilderIcon, MoleculeThumbnail } from "@/components/subjects/chemistry/builder/BuilderIcon";
import { builderPresets, formula, parseStructure, type Structure } from "@/lib/simulations/chemistry/builder";
import { angleShort, coreMoleculeSlugs, moleculeReferences, type MoleculeReference } from "@/lib/seo/molecules";
import { localDay, migrateShapeStreak, recordActivity } from "@/lib/app/progress";
import { DailyBuild, MoleculeOfTheDay, PracticeTiles, ProgressBar, ReminderCard } from "./HomeProgress";
import styles from "./kit.module.css";
import home from "./home.module.css";

const WORKSPACE = "learnerkits-molecular-workspace-v1";
const QUIZ = "learnerkits-daily-shape-v1";
type QuizLog = { day: number; streak: number; best: number; answered: number; correct: number; lastResult?: boolean };
const noLog: QuizLog = { day: -1, streak: 0, best: 0, answered: 0, correct: 0 };

const core = moleculeReferences.filter((m) => coreMoleculeSlugs.has(m.slug));
// Shapes in VSEPR order (fewest electron domains first), each with every molecule that has it.
const shapes = [...moleculeReferences]
  .sort((a, b) => a.domains - b.domains || a.lonePairs - b.lonePairs)
  .reduce<{ shape: string; molecules: MoleculeReference[] }[]>((groups, m) => {
    const group = groups.find((g) => g.shape === m.shape);
    if (group) group.molecules.push(m); else groups.push({ shape: m.shape, molecules: [m] });
    return groups;
  }, []);
const shapeNames = shapes.map((s) => s.shape);

// Small deterministic shuffle so the same day always shows the same options.
const seeded = (seed: number) => () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
function optionsFor(m: MoleculeReference, seed: number) {
  const random = seeded(seed + m.index);
  // Fisher–Yates: same result in every JS engine (sort with a random comparator is not).
  const shuffle = <T,>(list: T[]) => {
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    return list;
  };
  const others = shuffle(shapeNames.filter((s) => s !== m.shape)).slice(0, 3);
  return shuffle([...others, m.shape]);
}
const pairs = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const plain = (text: string) => text.toLowerCase().replace(/[₀-₉]/g, (d) => String("₀₁₂₃₄₅₆₇₈₉".indexOf(d))).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]/g, "");
const Formula = ({ text }: { text: string }) => <>{text.split(/(\d+)/).map((part, i) => /^\d+$/.test(part) ? <sub key={i}>{part}</sub> : part)}</>;

const iconPaths = {
  flame: "M12 3c1 5-4 6-4 10-1-1-1.5-2-1.5-3C2 16 6 21 12 21c7 0 10-7 6-13 0 3-1 4-2 5 0-4-1-7-4-10Z",
  target: "M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9ZM17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 12h.01",
  trophy: "M7 3h10v6a5 5 0 0 1-10 0V3Zm0 2H3v2a5 5 0 0 0 5 5m9-7h4v2a5 5 0 0 1-5 5m-4 2v6m-4 1h8",
  search: "M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-2 5 6 6",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  check: "m4 12 5 5L20 6",
};
function HomeIcon({ name }: { name: keyof typeof iconPaths }) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={iconPaths[name]} /></svg>;
}

function HomeSplash() {
  const [visible, setVisible] = useState(true);
  useLayoutEffect(() => {
    if (document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisible(false);
      return;
    }
    try {
      if (sessionStorage.getItem("kit-intro-seen")) {
        setVisible(false);
        return;
      }
    } catch { /* The intro also works when storage is unavailable. */ }
    const timeout = window.setTimeout(() => {
      try { sessionStorage.setItem("kit-intro-seen", "1"); } catch { /* Storage is optional. */ }
      setVisible(false);
    }, 3000);
    return () => window.clearTimeout(timeout);
  }, []);
  return visible && <div className={styles.splash} aria-hidden="true">
    <div className={styles.emblem}><img src="/favicon.svg" alt="" width="100" height="100" /></div>
    <strong>Molecule Kit</strong>
  </div>;
}

export function HomePreview({ locale, title }: { locale: string; title: string }) {
  const [day, setDay] = useState(0);
  const [molecule, setMolecule] = useState(core[0]);
  const [practice, setPractice] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);
  const [log, setLog] = useState<QuizLog>(noLog);
  const [saved, setSaved] = useState<Structure | null>(null);
  const [query, setQuery] = useState("");
  const [shape, setShape] = useState(shapes[2]?.shape ?? shapes[0].shape);

  useEffect(() => {
    // Everything date- or device-specific is read after load, so the static page stays the same for all.
    const today = localDay();
    setDay(today);
    setMolecule(core[today % core.length]);
    try {
      const stored: QuizLog = { ...noLog, ...JSON.parse(localStorage.getItem(QUIZ) ?? "{}") };
      migrateShapeStreak(stored.day, stored.streak); // the streak now counts any daily practice
      if (stored.day < today - 1) stored.streak = 0; // missed a day
      setLog(stored);
      if (stored.day === today && stored.lastResult !== undefined) setAnswer("done");
    } catch { /* first visit */ }
    try { const draft = localStorage.getItem(WORKSPACE); const structure = draft ? parseStructure(draft) : null; if (structure?.atoms.length) setSaved(structure); } catch { /* nothing saved */ }
  }, []);

  // A phone keeps the app alive overnight. When the date changes while Home is open, reload it so the
  // daily question, daily build, goals and streak all start the new day instead of showing yesterday's.
  useEffect(() => {
    if (!day) return;
    const check = () => { if (localDay() !== day) window.location.reload(); };
    const onShow = () => { if (document.visibilityState === "visible") check(); };
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("focus", check);
    const timer = window.setInterval(check, 60_000);
    return () => { document.removeEventListener("visibilitychange", onShow); window.removeEventListener("focus", check); window.clearInterval(timer); };
  }, [day]);

  const options = useMemo(() => optionsFor(molecule, practice ? Date.now() % 997 : day), [molecule, practice, day]);
  const answeredToday = !practice && log.day === day;
  const revealed = answer !== null;
  const right = answer === "done" ? log.lastResult : answer === molecule.shape;

  function choose(option: string) {
    if (revealed) return;
    setAnswer(option);
    if (practice || log.day === day) return;
    const correct = option === molecule.shape;
    const next: QuizLog = {
      day, answered: log.answered + 1, correct: log.correct + (correct ? 1 : 0), lastResult: correct,
      streak: correct ? log.streak + 1 : 0, best: Math.max(log.best, correct ? log.streak + 1 : 0),
    };
    setLog(next);
    try { localStorage.setItem(QUIZ, JSON.stringify(next)); } catch { /* storage full or blocked */ }
    recordActivity(day);
  }
  function another() {
    const pool = core.filter((m) => m.slug !== molecule.slug);
    setMolecule(pool[Math.floor(Math.random() * pool.length)]);
    setPractice(true); setAnswer(null); setHintOpen(false);
  }

  const needle = plain(query.trim());
  const results = needle ? moleculeReferences.filter((m) => [m.name, m.formula, m.shape].some((v) => plain(v).includes(needle))).slice(0, 6) : [];
  const shapeGroup = shapes.find((s) => s.shape === shape) ?? shapes[0];

  return <div className={styles.home}>
    <HomeSplash />
    <header className={styles.header}>
      <div className={styles.titleRow}>
        <h1><img src="/favicon.svg" width="46" height="46" alt="" />{title}</h1>
        <div className={styles.headerActions}>
          <HelpButton locale={locale} />
          <AboutButton locale={locale} />
        </div>
      </div>
      <div className={styles.lookup}>
    <label className={styles.search}>
      <span className={styles.srOnly}>Search molecules</span>
      <HomeIcon name="search" />
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search molecules" />
    </label>
    {needle && <ul className={styles.results}>
      {results.map((m) => <li key={m.slug}><Link href={`/en/simulations/molecular-geometry-3d#molecule=${m.slug}`}><b>{m.formula}</b><span>{m.name}</span><small>{m.shape}</small></Link></li>)}
      {!results.length && <li className={styles.noResult}>No molecule matches “{query}”.</li>}
    </ul>}

      </div>
    </header>
    <h2 className={home.groupLabel}>Today</h2>
    {day > 0 && <ProgressBar day={day} shapesAnswered={log.answered} shapeDoneToday={log.day === day} />}

    <section className={styles.hero} aria-labelledby="challenge-title">
      <MoleculeViewer index={molecule.index} label={`${molecule.name} in 3D`} />
      <div className={styles.quiz}>
      <div className={styles.heroHead}>
        <span className={styles.tag}>{practice ? "Practice" : "Daily challenge"}</span>
        {answeredToday && !practice && <span className={styles.heroFact}>Done for today <HomeIcon name="check" /></span>}
      </div>
      <h2 id="challenge-title" className={styles.question}>What shape is <Formula text={molecule.formula} />?</h2>
      {!revealed && <div className={styles.hint}>
        <button type="button" aria-expanded={hintOpen} aria-controls="shape-hint" onClick={() => setHintOpen(!hintOpen)}>
          <BuilderIcon name="info" />{hintOpen ? "Hide hint" : "Show hint"}
        </button>
        <p id="shape-hint" hidden={!hintOpen}>Count the groups around {molecule.center}: {pairs(molecule.bondingPairs, "bonding domain")} and {pairs(molecule.lonePairs, "lone pair")}.</p>
      </div>}
      <div className={styles.options} role="group" aria-label="Choose a shape">
        {options.map((option) => {
          const state = !revealed ? undefined : option === molecule.shape ? "right" : option === answer ? "wrong" : "idle";
          return <button key={option} type="button" data-state={state} disabled={revealed && state === "idle"} onClick={() => choose(option)}>{option}</button>;
        })}
      </div>
      {revealed && <div className={styles.feedback} data-right={right ? "true" : "false"} role="status">
        <strong>{right ? "Correct!" : `It's ${molecule.shape.toLowerCase()}.`}</strong>
        <p>{molecule.center} has {pairs(molecule.bondingPairs, "bonding domain")} and {pairs(molecule.lonePairs, "lone pair")} ({molecule.axe}), so the atoms form a {molecule.shape.toLowerCase()} shape · {angleShort(molecule)}.</p>
      </div>}
      <div className={styles.heroActions}>
        <button type="button" className={styles.secondary} onClick={another}>{revealed ? "Practice another" : "Skip"}</button>
        <Link className={styles.primary} href={`/${locale}/simulations/molecular-geometry-3d/#molecule=${molecule.slug}`}>Explore in 3D <HomeIcon name="arrow" /></Link>
      </div>
      </div>
    </section>

    {day > 0 && <div className={home.extras}>
      <DailyBuild day={day} locale={locale} />
      <MoleculeOfTheDay day={day} locale={locale} />
    </div>}

    <h2 className={home.groupLabel}>Keep going</h2>
    <Link className={styles.continue} href={`/${locale}/simulations/molecule-builder-3d`}>
      <span className={styles.thumb}>{saved ? <MoleculeThumbnail structure={saved} /> : <BuilderIcon name="new" />}</span>
      <span className={styles.continueText}>
        <small>{saved ? "Continue building" : "Start building"}</small>
        <strong>{saved ? <Formula text={formula(saved)} /> : "New molecule"}</strong>
        {saved && <em>{saved.atoms.length} atoms · {saved.bonds.length} bonds</em>}
      </span>
      <span className={styles.go} aria-hidden="true"><HomeIcon name="arrow" /></span>
    </Link>

    {day > 0 && <PracticeTiles day={day} locale={locale} />}

    <ReminderCard />

    <h2 className={home.groupLabel}>Explore</h2>
    <div className={styles.library}>
    <section className={styles.section} aria-labelledby="shapes-title">
      <div className={styles.sectionHead}><h2 id="shapes-title">Explore by shape</h2><span>{shapeGroup.molecules.length} molecules</span></div>
      <div className={styles.chipRow} role="group" aria-label="Shape">
        {shapes.map((s) => <button key={s.shape} type="button" aria-pressed={shape === s.shape} onClick={() => setShape(s.shape)}>{s.shape}</button>)}
      </div>
      <div key={shape} className={styles.cardRow}>
        {shapeGroup.molecules.map((m) => <Link key={m.slug} href={`/en/simulations/molecular-geometry-3d#molecule=${m.slug}`}>
          <b>{m.formula}</b><span>{m.name}</span><small>{angleShort(m)}</small>
        </Link>)}
      </div>
    </section>

    <section className={styles.section} aria-labelledby="starters-title">
      <div className={styles.sectionHead}><h2 id="starters-title">Build from a starter</h2><span>{builderPresets.length}</span></div>
      <div className={styles.starterRow}>
        {builderPresets.map((p) => <Link key={p.name} href={`/${locale}/simulations/molecule-builder-3d/#preset=${encodeURIComponent(p.name)}`}>
          <MoleculeThumbnail structure={p.structure} />
          <strong>{p.name}</strong>
        </Link>)}
      </div>
    </section>
    </div>
  </div>;
}
