"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { elements, familyColors } from "@/lib/simulations/chemistry/elements";
import { ElementComparisons } from "./ElementComparisons";
import { ElementQuiz } from "./ElementQuiz";
import { ElementSheet } from "./ElementSheet";
import styles from "./periodicTable.module.css";

type Element = (typeof elements)[number];

const families = Object.keys(familyColors);
const CELL = 50; // tile width (46px) + gap (4px); keep in sync with .grid in the CSS

const tone = (e: Element) => ({ "--tone": familyColors[e.family] }) as CSSProperties;
const fBlock = (e: Element) => e.family === "Lanthanide" || e.family === "Actinide";

/** All 118 elements. Scrolls sideways on a phone; "Full screen" turns it sideways to show the whole table at once. */
export function PeriodicTable({ locale }: { locale: string }) {
  const [query, setQuery] = useState("");
  const [family, setFamily] = useState("");
  const [open, setOpen] = useState<Element | null>(null);
  const [full, setFull] = useState(false);
  const [peek, setPeek] = useState<Element | null>(null);
  const [portrait, setPortrait] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<"table" | "compare" | "quiz">("table");
  const [pair, setPair] = useState<[string, string]>(["", ""]);

  // The tab lives in the address (#compare), so other screens can link straight to one.
  useEffect(() => {
    const read = () => { const h = window.location.hash.slice(1); if (h === "table" || h === "compare" || h === "quiz") setTab(h); };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  function chooseTab(next: "table" | "compare" | "quiz") {
    setTab(next);
    history.replaceState(history.state, "", `${window.location.pathname}${window.location.search}#${next}`);
  }
  // From an element's sheet: the first pick fills "First", the next fills "Second".
  function compareWith(symbol: string) {
    setPair(([a, b]) => !a ? [symbol, b] : symbol === a ? [a, b] : [a, symbol]);
    // Leaving full screen goes Back in history, which would reset the tab, so switch tab once that has settled.
    if (full) { closeFull(); setTimeout(() => chooseTab("compare"), 150); } else chooseTab("compare");
  }

  const q = query.trim().toLowerCase();
  const matches = useMemo(() => q ? elements.filter((e) => e.symbol.toLowerCase() === q || e.name.toLowerCase().startsWith(q) || String(e.number) === q) : [], [q]);
  const lit = (e: Element) => (q ? matches.includes(e) : true) && (!family || e.family === family);

  // Picking a family brings it into view: Noble gas lives in the last column, so the table slides right.
  const pickFamily = (name: string) => {
    setFamily(name);
    const members = elements.filter((e) => e.family === name);
    const main = members.filter((e) => e.row <= 7);
    const columns = (main.length ? main : members).map((e) => e.column);
    const left = name ? (Math.min(...columns) - 1) * CELL : 0;
    scroller.current?.scrollTo({ left, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  // Full screen: lay the table out sideways. If the phone is held upright the whole frame is rotated 90°;
  // if it is already landscape (the user turned it), it is shown as it is.
  useEffect(() => {
    if (!full) return;
    const measure = () => setPortrait(window.innerHeight > window.innerWidth);
    measure();
    window.addEventListener("resize", measure);
    // The Android back button and the browser's Back close the view instead of leaving the screen.
    window.history.pushState({ periodicFull: true }, "");
    const onPop = () => setFull(false);
    window.addEventListener("popstate", onPop);
    // Escape closes the element sheet first (it handles its own Escape); only then the full screen.
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("dialog[open]")) closeFull(); };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [full]);

  function openFull() { setPeek(null); setFull(true); }
  function closeFull() {
    if (window.history.state?.periodicFull) window.history.back(); // popstate then clears `full`
    else setFull(false);
  }
  // In full screen the details open over the table, so closing them returns to the table, not the small view.

  return (
    <div className={styles.page}>
      <header className={styles.appBar}>
        <h1>Elements</h1>
        {tab === "table" && <button className={styles.fullButton} onClick={openFull} aria-haspopup="dialog">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          Full screen
        </button>}
      </header>

      <div className={styles.tabs} role="tablist" aria-label="Elements">
        {([["table", "Table"], ["compare", "Compare"], ["quiz", "Quiz"]] as const).map(([id, label]) =>
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => chooseTab(id)}>{label}</button>)}
      </div>

      {tab === "table" && <>
      <label className={styles.search}>
        <span className={styles.srOnly}>Search elements</span>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, symbol or number" enterKeyHint="search" />
      </label>
      {q && <div className={styles.results} aria-live="polite">
        {matches.length ? matches.slice(0, 6).map((e) => <button key={e.symbol} onClick={() => setOpen(e)} style={tone(e)}><b>{e.symbol}</b>{e.name}</button>)
          : <p>No element matches “{query}”.</p>}
      </div>}

      <div className={styles.chips} role="group" aria-label="Highlight a family">
        <button aria-pressed={!family} onClick={() => pickFamily("")}>All</button>
        {families.map((name) => <button key={name} aria-pressed={family === name} onClick={() => pickFamily(family === name ? "" : name)}>
          <i style={{ background: familyColors[name] }} aria-hidden="true" />{name}
        </button>)}
      </div>

      <div className={styles.scroll} ref={scroller}>
        <div className={styles.grid}>
          {elements.map((e) => <button key={e.symbol} className={lit(e) ? undefined : styles.dim}
            style={{ gridColumn: e.column, gridRow: e.row, ...tone(e) }}
            onClick={() => setOpen(e)} aria-label={`${e.name}, atomic number ${e.number}`}>
            <small>{e.number}</small><strong>{e.symbol}</strong>
          </button>)}
          <span className={styles.fNote} style={{ gridColumn: "1 / 3", gridRow: 9 }}>57–71</span>
          <span className={styles.fNote} style={{ gridColumn: "1 / 3", gridRow: 10 }}>89–103</span>
        </div>
      </div>
      <p className={styles.hint}>Swipe sideways · tap an element · Full screen shows all 118</p>
      </>}

      {full && <div className={`${styles.full} ${portrait ? styles.turned : ""}`} role="dialog" aria-modal="true" aria-label="Periodic table, full screen">
        <div className={styles.fullGrid}>
          {elements.map((e) => <button key={e.symbol} className={`${peek === e ? styles.picked : ""} ${lit(e) ? "" : styles.dim}`}
            style={{ gridColumn: e.column, gridRow: e.row, ...tone(e) }}
            onClick={() => { setPeek(e); setOpen(e); }} aria-label={`${e.name}, atomic number ${e.number}`}>
            <small>{e.number}</small><strong>{e.symbol}</strong>
          </button>)}

          <div className={styles.fullBar}>
            <strong>Periodic table</strong>
            <button onClick={closeFull} aria-label="Close full screen">✕ Close</button>
          </div>

          <div className={styles.peek}>
            {peek ? <>
              <span className={styles.peekTile} style={tone(peek)}><small>{peek.number}</small><b>{peek.symbol}</b></span>
              <span className={styles.peekText}>
                <strong>{peek.name}</strong>
                <small>{peek.family} · Period {peek.period}{fBlock(peek) ? "" : ` · Group ${peek.column}`}</small>
                <button onClick={() => setOpen(peek)}>Details ›</button>
              </span>
            </> : <span className={styles.peekHint}>Tap an element</span>}
          </div>

          <span className={styles.fullNote} style={{ gridColumn: "1 / 3", gridRow: 9 }}>57–71</span>
          <span className={styles.fullNote} style={{ gridColumn: "1 / 3", gridRow: 10 }}>89–103</span>
        </div>
      </div>}

      {tab === "compare" && <ElementComparisons first={pair[0]} second={pair[1]} onChange={(a, b) => setPair([a, b])} />}
      {tab === "quiz" && <ElementQuiz />}

      <ElementSheet symbol={open?.symbol ?? null} locale={locale} onClose={() => setOpen(null)} onCompare={compareWith} />
    </div>
  );
}
