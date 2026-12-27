"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ComparePanel, ReactionsPanel } from "@/components/subjects/chemistry/builder/KitPanels";
import { emptyStructure, type Structure } from "@/lib/simulations/chemistry/builder";
import { knownMolecules } from "@/lib/simulations/chemistry/kit";
import { MoleculeLibrary } from "./MoleculeLibrary";
import styles from "./moleculeLibrary.module.css";

const tabs = [["library", "Library"], ["compare", "Compare"], ["reactions", "Reactions"]] as const;
type Tab = (typeof tabs)[number][0];
const isTab = (value: string): value is Tab => tabs.some(([id]) => id === value);

/** The Molecule tab: the library, a side-by-side comparison and the reaction animations. The address bar hash (#compare) keeps the tab on reload and back. */
export function MoleculeScreen() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("library");
  useEffect(() => {
    const read = () => { const hash = window.location.hash.slice(1); setTab(isTab(hash) ? hash : "library"); };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  function choose(next: Tab) {
    setTab(next);
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search + (next === "library" ? "" : `#${next}`));
  }
  // "Open in Builder" from a reaction: the molecule opens in the Builder, ready to edit.
  function openInBuilder(_structure: Structure, name: string) {
    const known = knownMolecules.find((m) => m.name === name);
    router.push(known ? `/en/simulations/molecule-builder-3d#molecule=${encodeURIComponent(known.key)}` : "/en/simulations/molecule-builder-3d");
  }
  return <>
    <div className={styles.tabs} role="tablist" aria-label="Molecules">
      {tabs.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => choose(id)}>{label}</button>)}
    </div>
    {tab === "library" && <MoleculeLibrary />}
    {tab === "compare" && <section className={styles.panel} aria-label="Compare two molecules">
      <p className={styles.intro}>Pick any two molecules to compare their formula, mass, atoms and bonds. Differences are highlighted.</p>
      <ComparePanel structure={emptyStructure} />
    </section>}
    {tab === "reactions" && <section className={styles.panel} aria-label="Reactions">
      <p className={styles.intro}>Choose a reaction and press Play to watch the atoms rearrange. The table checks that no atom is lost.</p>
      <ReactionsPanel onLoad={openInBuilder} />
    </section>}
  </>;
}
