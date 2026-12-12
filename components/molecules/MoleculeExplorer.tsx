"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppSheet } from "@/components/app/AppSheet";
import { MoleculeViewer } from "@/components/seo/MoleculeViewer";
import type { MoleculeDetails } from "@/lib/seo/molecule-details";
import styles from "./moleculeExplorer.module.css";

export type MoleculeRow = {
  index: number; slug: string; formula: string; asciiFormula: string; name: string; center: string; outer: string;
  bondingPairs: number; lonePairs: number; axe: string; shape: string; electronGeometry: string; bondAngle: string; angle: string;
  hybridization?: string; polarity: "Polar" | "Nonpolar" | "Ion"; core: boolean;
};

const host = (url: string) => new URL(url).hostname.replace(/^www\./, "");
const polarityLabel = (row: MoleculeRow) => (row.polarity === "Ion" ? "Ion (charged)" : row.polarity);

type Filters = { query: string; shape: string; polarity: string; lone: string; core: boolean };
const noFilters: Filters = { query: "", shape: "", polarity: "", lone: "", core: false };

/**
 * Every molecule and ion as a searchable list. Tapping a row opens its 3D model and details in a
 * bottom sheet, addressed as #<slug> so back/forward work. Longer details load on first open.
 */
export function MoleculeExplorer({ rows }: { rows: MoleculeRow[] }) {
  const [filters, setFilters] = useState<Filters>(noFilters);
  const [filtering, setFiltering] = useState(false);
  const [slug, setSlug] = useState<string | null>(null);
  const [details, setDetails] = useState<Record<string, MoleculeDetails | null>>({});
  const bySlug = useMemo(() => new Map(rows.map((row) => [row.slug, row])), [rows]);
  const selected = slug ? bySlug.get(slug) : undefined;
  const shapes = useMemo(() => [...new Map(rows.map((row) => [`${row.shape}|${row.axe}`, row])).values()], [rows]);
  const loneCounts = useMemo(() => [...new Set(rows.map((row) => row.lonePairs))].sort((a, b) => a - b), [rows]);

  // The address bar hash is the source of truth, so back/forward and shared links work.
  useEffect(() => {
    const read = () => { const hash = decodeURIComponent(window.location.hash.slice(1)); setSlug(bySlug.has(hash) ? hash : null); };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [bySlug]);

  useEffect(() => {
    if (selected && !(selected.slug in details)) {
      void import("@/lib/seo/molecule-details").then(({ moleculeDetails }) => setDetails((current) => ({ ...current, [selected.slug]: moleculeDetails(selected.slug) ?? null })));
    }
  }, [selected, details]);

  const close = useCallback(() => {
    if (window.location.hash) history.replaceState(history.state, "", window.location.pathname + window.location.search);
    setSlug(null);
  }, []);

  const set = (patch: Partial<Filters>) => setFilters((current) => ({ ...current, ...patch }));
  const needle = filters.query.trim().toLowerCase();
  const visible = rows.filter((row) =>
    (!needle || [row.formula, row.asciiFormula, row.name, row.shape, row.axe, row.center].some((value) => value.toLowerCase().includes(needle))) &&
    (!filters.shape || `${row.shape}|${row.axe}` === filters.shape) &&
    (!filters.polarity || row.polarity === filters.polarity) &&
    (filters.lone === "" || row.lonePairs === Number(filters.lone)) &&
    (!filters.core || row.core));
  const active = [filters.shape, filters.polarity, filters.lone].filter(Boolean).length + (filters.core ? 1 : 0);
  const info = selected ? details[selected.slug] : undefined;

  return <div className={styles.explorer}>
    <div className={styles.searchRow} role="search">
      <input type="search" value={filters.query} onChange={(event) => set({ query: event.target.value })} placeholder="Search molecules" aria-label="Search molecules" />
      <button type="button" className={styles.filterButton} onClick={() => setFiltering(true)} aria-haspopup="dialog">Filters{active > 0 && <b>{active}</b>}</button>
    </div>
    <p className={styles.count} aria-live="polite">{visible.length === rows.length ? `${rows.length} molecules and ions` : `${visible.length} of ${rows.length}`}</p>

    <ul className={styles.list}>
      {visible.map((row) => <li key={row.slug} id={row.slug}>
        <a href={`#${row.slug}`} aria-label={`${row.name} (${row.asciiFormula}), ${row.shape}`}>
          <b>{row.formula}</b>
          <span><strong>{row.name}</strong><small>{row.shape} · {row.angle}</small></span>
          <i aria-hidden="true">›</i>
        </a>
      </li>)}
    </ul>
    {!visible.length && <p className={styles.empty}>No match. <button type="button" className={styles.link} onClick={() => setFilters(noFilters)}>Clear filters</button></p>}

    <AppSheet open={filtering} title="Filters" onClose={() => setFiltering(false)}>
      <div className={styles.filters}>
        <label><span>Shape</span>
          <select value={filters.shape} onChange={(event) => set({ shape: event.target.value })}>
            <option value="">All shapes</option>
            {shapes.map((row) => <option key={`${row.shape}|${row.axe}`} value={`${row.shape}|${row.axe}`}>{row.shape} ({row.axe})</option>)}
          </select>
        </label>
        <span className={styles.label}>Polarity</span>
        <div className={styles.chips} role="group" aria-label="Polarity">
          {[["", "All"], ["Polar", "Polar"], ["Nonpolar", "Nonpolar"], ["Ion", "Ions"]].map(([value, label]) => <button key={label} type="button" aria-pressed={filters.polarity === value} onClick={() => set({ polarity: value })}>{label}</button>)}
        </div>
        <span className={styles.label}>Lone pairs</span>
        <div className={styles.chips} role="group" aria-label="Lone pairs on the central atom">
          <button type="button" aria-pressed={filters.lone === ""} onClick={() => set({ lone: "" })}>Any</button>
          {loneCounts.map((count) => <button key={count} type="button" aria-pressed={filters.lone === String(count)} onClick={() => set({ lone: String(count) })}>{count}</button>)}
        </div>
        <button type="button" role="switch" aria-checked={filters.core} className={styles.switch} onClick={() => set({ core: !filters.core })}><span>Textbook examples only</span><i aria-hidden="true" /></button>
        <div className={styles.sheetActions}>
          <button type="button" className={styles.secondary} onClick={() => setFilters({ ...noFilters, query: filters.query })}>Clear</button>
          <button type="button" className={styles.primary} onClick={() => setFiltering(false)}>Show {visible.length}</button>
        </div>
      </div>
    </AppSheet>

    <AppSheet open={!!selected} title={selected ? `${selected.formula} · ${selected.name}` : ""} onClose={close} tall>
      {selected && <div className={styles.detail}>
        <MoleculeViewer key={selected.slug} index={selected.index} label={`3D model of ${selected.name}`} />
        <dl className={styles.facts}>
          <div><dt>Shape</dt><dd>{selected.shape}</dd></div>
          <div><dt>Electron geometry</dt><dd>{selected.electronGeometry}</dd></div>
          <div><dt>Bond angle</dt><dd>{selected.bondAngle}</dd></div>
          <div><dt>AXE</dt><dd>{selected.axe}</dd></div>
          <div><dt>Lone pairs on {selected.center}</dt><dd>{selected.lonePairs}</dd></div>
          <div><dt>Polarity</dt><dd>{polarityLabel(selected)}</dd></div>
          {selected.hybridization && <div><dt>Hybridization</dt><dd>{selected.hybridization}</dd></div>}
          {info?.bondLength && <div><dt>{selected.center}–{selected.outer} bond</dt><dd>{info.bondLength.text}</dd></div>}
        </dl>
        {info === undefined ? <p className={styles.muted} role="status">Loading…</p> : info && <details className={styles.notes}><summary>More details</summary>
          <h3>Why {selected.shape.toLowerCase()}?</h3><p>{info.why}</p>
          {info.lewis && <><h3>Lewis structure</h3><ol>{info.lewis.steps.map((step) => <li key={step}>{step}</li>)}</ol></>}
          <h3>Polarity</h3><p>{info.polarity}</p>
          {info.about?.source && <p className={styles.source}>Source: <a href={info.about.source} rel="noopener">{host(info.about.source)}</a></p>}
        </details>}
        <Link className={styles.primary} href={`/en/simulations/molecular-geometry-3d#molecule=${selected.slug}`}>Open in Geometry</Link>
      </div>}
    </AppSheet>
  </div>;
}
