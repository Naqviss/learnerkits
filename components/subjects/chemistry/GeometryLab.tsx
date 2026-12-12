"use client";

import { useEffect, useState } from "react";
import { AppSheet } from "@/components/app/AppSheet";
import { getMoleculeReference } from "@/lib/seo/molecules";
import { bondLengthShort } from "@/lib/simulations/chemistry/bondLengths";
import { elementColorNames, moleculeName, molecules } from "@/lib/simulations/chemistry/model";
import { solidStructures } from "@/lib/simulations/chemistry/solidStructures";
import { MolecularScene } from "./MolecularScene";
import { MoleculePicker } from "./MoleculePicker";
import styles from "./geometry.module.css";

export function GeometryLab() {
  const [index, setIndex] = useState(0);
  const [resetKey, setResetKey] = useState(0);
  const [picking, setPicking] = useState(false);

  useEffect(() => {
    const selectLinkedMolecule = () => {
      const slug = new URLSearchParams(window.location.hash.slice(1)).get("molecule")
        ?? new URLSearchParams(window.location.search).get("molecule");
      const linked = slug && getMoleculeReference(slug);
      if (linked) setIndex(linked.index);
    };
    selectLinkedMolecule();
    window.addEventListener("hashchange", selectLinkedMolecule);
    return () => window.removeEventListener("hashchange", selectLinkedMolecule);
  }, []);

  const solid = solidStructures[index - molecules.length];
  const molecule = molecules[index] ?? molecules[0];
  const title = solid ? solid.formula : molecule.formula;
  const subtitle = solid ? solid.name : moleculeName(molecule.formula);
  const facts = solid ? [
    ["Type", solid.family],
    ["Spacing", solid.distances.join(" · ")],
  ] : [
    ["Shape", molecule.shape],
    ["Bond angle", `${molecule.angle}°`],
    ["Bond length", bondLengthShort(molecule.formula) ?? "—"],
    ["Lone pairs", String(molecule.lone)],
  ];
  const colours = (solid?.elements ?? [...new Set([molecule.center, molecule.outer])])
    .map((element) => `${element} ${elementColorNames[element] ?? (element === "Cu" ? "copper" : "white")}`);

  return (
    <div className={styles.page}>
      <header className={styles.appBar}>
        <h1>Geometry</h1>
        <button className={styles.textButton} onClick={() => { setIndex(0); setResetKey((key) => key + 1); }}>Reset</button>
      </header>

      <button className={styles.switcher} onClick={() => setPicking(true)} aria-haspopup="dialog">
        <span><strong>{title}</strong><small>{subtitle}</small></span>
        <span className={styles.change}>Change <span aria-hidden="true">▾</span></span>
      </button>

      <section className={`kitStage ${styles.stage}`} aria-label="3D model">
        <MolecularScene molecule={solid ? 0 : index} structure={solid} paused={false} resetKey={resetKey} />
      </section>

      <dl className={styles.facts}>
        {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      <p className={styles.colours}>{colours.join(" · ")}</p>

      <AppSheet open={picking} title="Choose a molecule" onClose={() => setPicking(false)} tall>
        <MoleculePicker label="Molecules and solids" value={index} onChange={(next) => { setIndex(next); setPicking(false); }} />
      </AppSheet>
    </div>
  );
}
