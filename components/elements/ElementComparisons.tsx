"use client";

import { useState, type CSSProperties } from "react";
import { compareGroups, groupInfos } from "@/lib/simulations/chemistry/groups";
import { atomicMass } from "@/lib/simulations/chemistry/kit";
import { elementBySymbol, elements, familyColors } from "@/lib/simulations/chemistry/elements";
import { elementProperties } from "@/lib/simulations/chemistry/elementProperties";
import { block, valence } from "./ElementSheet";
import styles from "./elementComparisons.module.css";

type Element = (typeof elements)[number];

const elementOptions = [...elements].sort((a, b) => a.name.localeCompare(b.name, "en"));
const fBlock = (e: Element) => e.family === "Lanthanide" || e.family === "Actinide";

const properties: { label: string; value: (element: Element) => string | number }[] = [
  { label: "Atomic number", value: (e) => e.number },
  { label: "Atomic mass", value: (e) => atomicMass[e.symbol] !== undefined ? `${atomicMass[e.symbol].toFixed(3)} u` : "—" },
  { label: "Family", value: (e) => e.family },
  { label: "Period", value: (e) => e.period },
  { label: "Group", value: (e) => fBlock(e) ? "—" : e.column },
  { label: "Block", value: (e) => `${block(e)}-block` },
  { label: "Valence electrons", value: (e) => valence(e) ?? "—" },
  { label: "Electronegativity", value: (e) => elementProperties[e.symbol]?.electronegativity?.toFixed(2) ?? "—" },
  { label: "Ionization potential", value: (e) => { const v = elementProperties[e.symbol]?.ionization; return v ? `${v} kJ/mol` : "—"; } },
  { label: "Atomic size", value: (e) => { const v = elementProperties[e.symbol]?.radius; return v ? `${v} pm` : "—"; } },
  { label: "Oxidation states", value: (e) => elementProperties[e.symbol]?.oxidation.join(", ") || "—" },
];

const tone = (e: Element) => ({ "--tone": familyColors[e.family] }) as CSSProperties;

function ElementSelect({ label, value, other, onChange }: { label: string; value: string; other: string; onChange: (symbol: string) => void }) {
  return (
    <label>
      {label}
      <select value={value} onChange={(event) => onChange(event.currentTarget.value)}>
        <option value="">Select an element</option>
        {elementOptions.map(({ name, symbol }) => (
          <option key={symbol} value={symbol} disabled={symbol === other}>{name} ({symbol})</option>
        ))}
      </select>
    </label>
  );
}

const examples: [string, string, string][] = [["Na", "K", "Two alkali metals"], ["O", "S", "Same group"], ["F", "Cl", "Halogens"], ["C", "Si", "Carbon and silicon"]];

const groupExamples: [number, number][] = [[1, 17], [1, 2], [16, 17], [17, 18]];

/** Group A vs group B: a short comparison of two columns of the periodic table. */
function GroupComparisonView() {
  const [a, setA] = useState(1), [b, setB] = useState(17);
  const result = compareGroups(a, b);
  const select = (label: string, value: number, set: (n: number) => void) => (
    <label>{label}
      <select value={value} onChange={(e) => set(Number(e.currentTarget.value))}>
        {groupInfos.map((g) => <option key={g.group} value={g.group}>Group {g.group} · {g.name}</option>)}
      </select>
    </label>
  );
  return <>
    <div className={styles.selects}>{select("Group A", a, setA)}{select("Group B", b, setB)}</div>
    <div className={styles.actions}>
      <button type="button" onClick={() => { setA(b); setB(a); }}>Swap</button>
      {groupExamples.map(([x, y]) => <button key={`${x}-${y}`} type="button" onClick={() => { setA(x); setB(y); }}>{x} vs {y}</button>)}
    </div>
    <p className={styles.takeaway} role="status">{result.takeaway}</p>
    <table className={styles.properties} aria-label="Group comparison">
      <thead><tr><th scope="col"> </th><th scope="col">Group {result.a.group}<br /><small>{result.a.name}</small></th><th scope="col">Group {result.b.group}<br /><small>{result.b.name}</small></th></tr></thead>
      <tbody>{result.rows.map((r) => <tr key={r.label}><th scope="row">{r.label}</th><td data-diff={r.a !== r.b}>{r.a}</td><td data-diff={r.a !== r.b}>{r.b}</td></tr>)}</tbody>
    </table>
    <div className={styles.about}><p><b>Group {result.a.group}:</b> {result.a.summary}</p><p><b>Group {result.b.group}:</b> {result.b.summary}</p></div>
  </>;
}

/** Side-by-side comparison of two elements, or of two groups. The pair is held by the Elements screen so the element sheet can fill it. */
export function ElementComparisons({ first, second, onChange }: { first: string; second: string; onChange: (first: string, second: string) => void }) {
  const [mode, setMode] = useState<"elements" | "groups">("elements");
  const left = elementBySymbol[first], right = elementBySymbol[second];
  const ready = left && right && left !== right;
  return (
    <section id="compare-elements" className={styles.card} aria-labelledby="compare-heading">
      <h2 id="compare-heading">Compare</h2>
      <div className={styles.modes} role="group" aria-label="What to compare">
        <button type="button" aria-pressed={mode === "elements"} onClick={() => setMode("elements")}>Element vs element</button>
        <button type="button" aria-pressed={mode === "groups"} onClick={() => setMode("groups")}>Group vs group</button>
      </div>
      {mode === "groups" ? <GroupComparisonView /> : <>
      <div className={styles.selects}>
        <ElementSelect label="First element" value={first} other={second} onChange={(v) => onChange(v, second)} />
        <ElementSelect label="Second element" value={second} other={first} onChange={(v) => onChange(first, v)} />
      </div>
      <div className={styles.actions}>
        <button type="button" onClick={() => onChange(second, first)} disabled={!first && !second}>Swap</button>
        <button type="button" onClick={() => onChange("", "")} disabled={!first && !second}>Clear</button>
      </div>
      {ready ? <>
        <div className={styles.heads}>
          {[left, right].map((e) => <div key={e.symbol} className={styles.tile} style={tone(e)}><small>{e.number}</small><strong>{e.symbol}</strong><span>{e.name}</span></div>)}
        </div>
        <table className={styles.properties} aria-label="Element properties">
          <thead><tr><th scope="col">Property</th><th scope="col">{left.name}</th><th scope="col">{right.name}</th></tr></thead>
          <tbody>
            {properties.map(({ label, value }) => {
              const a = String(value(left)), b = String(value(right));
              return <tr key={label}><th scope="row">{label}</th><td data-diff={a !== b}>{a}</td><td data-diff={a !== b}>{b}</td></tr>;
            })}
          </tbody>
        </table>
        <p className={styles.note}>Bold values differ. Atomic mass uses standard atomic weights. Electronegativity is on the Pauling scale; ionization potential is the first ionization energy; atomic size is the covalent radius (1 pm = 10⁻¹² m); oxidation states are the common ones. A dash means no value is defined or measured.</p>
      </> : <>
        <p className={styles.note}>Pick two elements, or tap an element in the Table and choose Compare. Try one of these:</p>
        <div className={styles.examples}>{examples.map(([a, b, text]) => <button key={a + b} type="button" onClick={() => onChange(a, b)}><b>{a} · {b}</b><small>{text}</small></button>)}</div>
      </>}
      </>}
    </section>
  );
}
