"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MoleculeThumbnail } from "./builder/BuilderIcon";
import { moleculeGroups, moleculeIndex, structureOf, type MoleculeEntry } from "@/lib/simulations/chemistry/moleculeIndex";
import styles from "./chemistry.module.css";

const PAGE_SIZE = 48;

/**
 * The molecule library as a picker: search, filter by kind, and tap a card to put it on the stage.
 * Shapes are deliberately not shown, because identifying a molecule's shape is the student's task.
 * Molecules and crystals that have a shape model report their index; the others report their library key.
 */
export function MoleculePicker({ label, value, libKey, onChange, onLibrary }: { label: string; value: number; libKey: string | null; onChange: (index: number) => void; onLibrary: (key: string) => void }) {
  const [query, setQuery] = useState(""), [group, setGroup] = useState("All"), [shown, setShown] = useState(PAGE_SIZE);
  const entries = useMemo(() => moleculeIndex(), []), groups = useMemo(() => moleculeGroups(), []);
  const grid = useRef<HTMLUListElement>(null);
  const needle = query.toLowerCase().replace(/[^a-z0-9]+/g, "");
  const matches = entries.filter((e) => (group === "All" || e.group === group) && (!needle || e.search.includes(needle)));
  const visible = matches.slice(0, shown);
  const chosen = (e: MoleculeEntry) => libKey ? e.key === libKey && e.modelIndex === undefined : e.modelIndex === value;
  const pick = (e: MoleculeEntry) => { if (e.modelIndex !== undefined) onChange(e.modelIndex); else if (e.key) onLibrary(e.key); };
  const change = (fn: () => void) => { fn(); setShown(PAGE_SIZE); };
  // Keep the chosen card in view, e.g. after a reference-page link.
  useEffect(() => { grid.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest" }); }, [value, libKey]);
  return <div className={styles.picker}>
    <div className={styles.pickerHead}><b>{label}</b><span>{entries.length} molecules and structures</span></div>
    <input type="search" value={query} onChange={(e) => change(() => setQuery(e.target.value))} placeholder="Search: water, caffeine, C3H8, SF6…" aria-label="Search molecules" />
    <div className={styles.pickerChips} role="group" aria-label="Kind of molecule">
      {["All", ...groups].map((g) => <button key={g} type="button" aria-pressed={group === g} onClick={() => change(() => setGroup(g))}>{g}</button>)}
    </div>
    <p className={styles.pickerCount} aria-live="polite">{matches.length === entries.length ? `${entries.length} molecules` : `${matches.length} of ${entries.length}`}</p>
    <ul className={styles.pickerGrid} ref={grid} aria-label={label}>
      {visible.map((e) => <li key={e.id}>
        <button type="button" aria-pressed={chosen(e)} aria-label={`${e.name}, ${e.formula}`} onClick={() => pick(e)}>
          {e.key ? <MoleculeThumbnail structure={structureOf(e.key)!} /> : <span className={styles.pickerTile} aria-hidden="true">{e.formula}</span>}
          <b>{e.formula}</b><span>{e.name}</span>
        </button>
      </li>)}
    </ul>
    {matches.length > visible.length && <button type="button" className={styles.pickerMore} onClick={() => setShown((n) => n + PAGE_SIZE)}>Show more ({matches.length - visible.length} left)</button>}
    {!matches.length && <p className={styles.pickerEmpty}>No molecule matches “{query}”. Try a name or a formula such as C2H6O.</p>}
  </div>;
}
