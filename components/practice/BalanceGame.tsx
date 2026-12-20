"use client";

import { Fragment, useState } from "react";
import { MoleculeThumbnail } from "@/components/subjects/chemistry/builder/BuilderIcon";
import { formula } from "@/lib/simulations/chemistry/builder";
import { molecule } from "@/lib/simulations/chemistry/kit";
import { answerFor, balancingReactions, isBalancedWith, isLowestTerms, tallies } from "@/lib/simulations/chemistry/practice";
import { markBalanced, useBalanced } from "@/lib/app/progress";
import styles from "./practice.module.css";

const Sub = ({ text }: { text: string }) => <>{text.split(/(\d+)/).map((p, i) => /^\d+$/.test(p) ? <sub key={i}>{p}</sub> : p)}</>;
const groups = [...new Set(balancingReactions.map((r) => r.group))];
const MAX = 20;

/** Balance real equations by changing the numbers in front of each formula. Atoms are counted live. */
export function BalanceGame() {
  const solved = useBalanced();
  const firstOpen = balancingReactions.find((r) => !solved.includes(r.id)) ?? balancingReactions[0];
  const [id, setId] = useState(firstOpen.id);
  const reaction = balancingReactions.find((r) => r.id === id)!;
  const species = [...reaction.reactants, ...reaction.products];
  const [coefficients, setCoefficients] = useState<number[]>(() => species.map(() => 1));
  const [verdict, setVerdict] = useState<{ kind: "good" | "bad" | "info"; text: string } | null>(null);
  const [hints, setHints] = useState(0);
  const counts = tallies(reaction, coefficients);
  const done = solved.filter((s) => balancingReactions.some((r) => r.id === s)).length;

  function choose(next: string) {
    const r = balancingReactions.find((x) => x.id === next)!;
    setId(next); setCoefficients([...r.reactants, ...r.products].map(() => 1)); setVerdict(null); setHints(0);
  }
  function step(i: number, by: number) {
    setCoefficients((c) => c.map((v, j) => j === i ? Math.max(1, Math.min(MAX, v + by)) : v));
    setVerdict(null);
  }
  function check() {
    if (!isBalancedWith(reaction, coefficients)) {
      const off = counts.filter((t) => t.left !== t.right).map((t) => `${t.element} (${t.left} left, ${t.right} right)`);
      setVerdict({ kind: "bad", text: `Not balanced yet: ${off.join(", ")}.` });
    } else if (!isLowestTerms(coefficients)) {
      setVerdict({ kind: "info", text: "Balanced, but every number shares a common factor. Divide them all by it to get the lowest whole numbers." });
    } else {
      setVerdict({ kind: "good", text: `Balanced! ${reaction.note}` });
      markBalanced(reaction.id);
    }
  }
  function hint() {
    const answer = answerFor(reaction);
    const wrong = answer.findIndex((n, i) => n !== coefficients[i]);
    if (wrong < 0) return;
    setCoefficients((c) => c.map((v, i) => i === wrong ? answer[i] : v));
    setHints((h) => h + 1);
    setVerdict({ kind: "info", text: `Hint: the number in front of ${molecule(species[wrong][1]).name.toLowerCase()} is ${answer[wrong]}.` });
  }
  function nextOpen() {
    const after = balancingReactions.slice(balancingReactions.indexOf(reaction) + 1).concat(balancingReactions);
    const next = after.find((r) => !solved.includes(r.id) && r.id !== reaction.id) ?? after[0];
    choose(next.id);
  }

  return <section className={styles.card} aria-labelledby="balance-title">
    <div className={styles.spread}><h2 id="balance-title">Balance the equation</h2><span className={styles.muted}>{done} of {balancingReactions.length} balanced</span></div>
    <select value={id} onChange={(e) => choose(e.target.value)} aria-label="Choose an equation">
      {groups.map((g) => <optgroup key={g} label={g}>{balancingReactions.filter((r) => r.group === g).map((r) => <option key={r.id} value={r.id}>{solved.includes(r.id) ? "✓ " : ""}{r.name}</option>)}</optgroup>)}
    </select>
    <p className={styles.muted}>Change the number in front of each molecule until every kind of atom appears the same number of times on both sides. You cannot change the formulas themselves.</p>

    <div className={styles.equation}>
      {species.map(([, key], i) => <Fragment key={`${key}${i}`}>
        {i > 0 && <span className={i === reaction.reactants.length ? styles.arrow : styles.plus} aria-hidden="true">{i === reaction.reactants.length ? "→" : "+"}</span>}
        <div className={styles.species}>
          <MoleculeThumbnail structure={molecule(key).structure} />
          <b><Sub text={formula(molecule(key).structure)} /></b>
          <span className={styles.stepper}>
            <button type="button" onClick={() => step(i, -1)} disabled={coefficients[i] <= 1} aria-label={`Fewer ${molecule(key).name}`}>−</button>
            <output aria-live="polite" aria-label={`${molecule(key).name} count`}>{coefficients[i]}</output>
            <button type="button" onClick={() => step(i, 1)} disabled={coefficients[i] >= MAX} aria-label={`More ${molecule(key).name}`}>+</button>
          </span>
        </div>
      </Fragment>)}
    </div>

    <table className={styles.tally}>
      <caption className={styles.muted}>Atoms on each side</caption>
      <thead><tr><th scope="col">Atom</th><th scope="col">Left</th><th scope="col">Right</th></tr></thead>
      <tbody>{counts.map((t) => <tr key={t.element}><th scope="row">{t.element}</th><td data-ok={t.left === t.right}>{t.left}</td><td data-ok={t.left === t.right}>{t.right}</td></tr>)}</tbody>
    </table>

    {verdict && <p className={styles.verdict} data-kind={verdict.kind} role="status">{verdict.text}</p>}
    <div className={styles.row}>
      <button type="button" className={styles.primary} onClick={check}>Check</button>
      <button type="button" className={styles.secondary} onClick={hint} disabled={answerFor(reaction).every((n, i) => n === coefficients[i])}>Hint{hints ? ` (${hints})` : ""}</button>
      <button type="button" className={styles.secondary} onClick={nextOpen}>Next equation</button>
    </div>
  </section>;
}
