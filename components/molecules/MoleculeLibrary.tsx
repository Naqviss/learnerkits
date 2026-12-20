"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { MoleculeThumbnail } from "@/components/subjects/chemistry/builder/BuilderIcon";
import { moleculeGroups, moleculeIndex, structureOf } from "@/lib/simulations/chemistry/moleculeIndex";
import styles from "./moleculeLibrary.module.css";

const PAGE_SIZE = 48;

/** All molecules in one place: search, filter by kind, tap one to open its 3D structure. */
export function MoleculeLibrary() {
  const [query, setQuery] = useState(""), [group, setGroup] = useState("All"), [shown, setShown] = useState(PAGE_SIZE);
  const entries = useMemo(() => moleculeIndex(), []), groups = useMemo(() => moleculeGroups(), []);
  const needle = query.toLowerCase().replace(/[^a-z0-9]+/g, "");
  const matches = entries.filter((e) => (group === "All" || e.group === group) && (!needle || e.search.includes(needle)));
  const visible = matches.slice(0, shown);
  const change = (fn: () => void) => { fn(); setShown(PAGE_SIZE); };

  return <div className={styles.library}>
    <input type="search" className={styles.search} placeholder="Search: water, caffeine, C3H8…" aria-label="Search molecules" value={query} onChange={(e) => change(() => setQuery(e.target.value))} />
    <div className={styles.chips} role="group" aria-label="Kind of molecule">
      {["All", ...groups].map((g) => <button key={g} type="button" aria-pressed={group === g} onClick={() => change(() => setGroup(g))}>{g}</button>)}
    </div>
    <p className={styles.count} aria-live="polite">{matches.length === entries.length ? `${entries.length} molecules` : `${matches.length} of ${entries.length}`}</p>
    <ul className={styles.grid}>
      {visible.map((e) => <li key={e.id}>
        <Link href={e.href} aria-label={`${e.name}, ${e.formula}. Open the 3D structure`}>
          {e.key ? <MoleculeThumbnail structure={structureOf(e.key)!} /> : <span className={styles.tile} aria-hidden="true">{e.formula}</span>}
          <b>{e.formula}</b><span>{e.name}</span>
        </Link>
      </li>)}
    </ul>
    {matches.length > visible.length && <button type="button" className={styles.more} onClick={() => setShown((n) => n + PAGE_SIZE)}>Show more ({matches.length - visible.length} left)</button>}
    {!matches.length && <p className={styles.empty}>No molecule matches “{query}”. Try a name or a formula such as C2H6O.</p>}
  </div>;
}
