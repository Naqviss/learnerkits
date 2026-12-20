"use client";

import { useState } from "react";
import { parseFormula, percentComposition } from "@/lib/simulations/chemistry/practice";
import { elementBySymbol } from "@/lib/simulations/chemistry/elements";
import styles from "./practice.module.css";

const examples = ["H2SO4", "Ca(OH)2", "NaCl", "C6H12O6", "CuSO4·5H2O", "Al2(SO4)3", "KMnO4"];

/** Type any formula and see its molar mass, how it is added up, and the mass percent of each element. */
export function MassCalculator() {
  const [text, setText] = useState("H2SO4");
  let result: ReturnType<typeof parseFormula> | null = null, error = "";
  try { result = text.trim() ? parseFormula(text) : null; } catch (e) { error = e instanceof Error ? e.message : "Could not read that formula."; }
  const parts = result?.mass != null ? percentComposition(result.counts) : [];

  return <section className={styles.card} aria-labelledby="mass-title">
    <h2 id="mass-title">Molar mass calculator</h2>
    <input className={styles.formulaInput} value={text} onChange={(e) => setText(e.target.value)} aria-label="Chemical formula" placeholder="Type a formula, e.g. Ca(OH)2"
      autoCapitalize="off" autoCorrect="off" spellCheck={false} maxLength={60} />
    <div className={styles.chips} role="group" aria-label="Examples">
      {examples.map((x) => <button key={x} type="button" aria-pressed={text === x} onClick={() => setText(x)}>{x}</button>)}
    </div>
    {error && <p className={styles.error} role="status">{error}</p>}
    {result && result.mass === null && <p className={styles.error} role="status">The app has no standard atomic weight on file for {result.unknown.map((el) => elementBySymbol[el]?.name ?? el).join(", ")}.</p>}
    {result?.mass != null && <>
      <p className={styles.big} aria-live="polite">{result.mass.toFixed(2)} g/mol</p>
      <table className={styles.tally}>
        <thead><tr><th scope="col">Element</th><th scope="col">Atoms</th><th scope="col">Mass</th><th scope="col">% by mass</th></tr></thead>
        <tbody>{parts.map((p) => <tr key={p.element}>
          <th scope="row">{p.element}</th><td>{p.count}</td><td>{p.mass.toFixed(2)}</td>
          <td>{p.percent.toFixed(1)}%<span className={styles.bar} style={{ width: `${p.percent}%` }} aria-hidden="true" /></td>
        </tr>)}</tbody>
      </table>
      <p className={styles.muted}>Uses IUPAC standard atomic weights, rounded. Brackets multiply what is inside them; a dot adds water of crystallisation (CuSO4·5H2O). Charges at the end are ignored.</p>
    </>}
  </section>;
}
