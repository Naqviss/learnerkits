"use client";

import { ShareSimulation } from "@/components/app/ShareSimulation";
import { useEffect, useState } from "react";
import { AppSheet } from "@/components/app/AppSheet";
import type { MoleculeDetails } from "@/lib/seo/molecule-details";
import { getMoleculeReference, moleculeReferences } from "@/lib/seo/molecules";
import { bondLengthShort } from "@/lib/simulations/chemistry/bondLengths";
import { moleculeName, molecules } from "@/lib/simulations/chemistry/model";
import { solidStructures } from "@/lib/simulations/chemistry/solidStructures";
import { elementBySymbol } from "@/lib/simulations/chemistry/elements";
import Link from "next/link";
import { BuilderIcon } from "./builder/BuilderIcon";
import { ElementSheet } from "@/components/elements/ElementSheet";
import { atomColors, MolecularScene } from "./MolecularScene";
import { MoleculePicker } from "./MoleculePicker";
import styles from "./geometry.module.css";

export function GeometryLab({ locale = "en" }: { locale?: string } = {}) {
  const [index, setIndex] = useState(0);
  const [resetKey, setResetKey] = useState(0);
  const [picking, setPicking] = useState(false);
  const [symbol, selectElement] = useState<string | null>(null);
  const element = symbol ? elementBySymbol[symbol] : undefined;
  const [showInfo, setShowInfo] = useState(false);
  const [details, setDetails] = useState<Record<string, MoleculeDetails | null>>({});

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
  const reference = solid ? undefined : moleculeReferences[index];
  const info = reference ? details[reference.slug] : undefined;

  // The longer write-ups are a separate chunk: load them the first time the sheet opens for a molecule.
  useEffect(() => {
    if (!showInfo || !reference || reference.slug in details) return;
    void import("@/lib/seo/molecule-details").then(({ moleculeDetails }) =>
      setDetails((current) => ({ ...current, [reference.slug]: moleculeDetails(reference.slug) ?? null })));
  }, [showInfo, reference, details]);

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
  const symbols = solid?.elements ?? [...new Set([molecule.center, molecule.outer])];

  return (
    <div className={styles.page}>
      <header className={styles.appBar}>
        <h1>Molecule</h1>
        <ShareSimulation locale={locale} slug="molecular-geometry-3d" title="Molecular Geometry" />
        <button className={styles.textButton} onClick={() => { setIndex(0); setResetKey((key) => key + 1); }}>Reset</button>
      </header>

      <div className={styles.switchRow}>
        <button className={styles.switcher} onClick={() => setPicking(true)} aria-haspopup="dialog">
          <span><strong>{title}</strong><small>{subtitle}</small></span>
          <span className={styles.change}>Change <span aria-hidden="true">▾</span></span>
        </button>

      </div>

      <section className={`kitStage ${styles.stage}`} aria-label="3D model">
        <MolecularScene molecule={solid ? 0 : index} structure={solid} onElementSelect={selectElement} paused={Boolean(element)} resetKey={resetKey} />
        <div className={styles.colours} role="group" aria-label="Element details">
          {symbols.map((item) => <button key={item} aria-haspopup="dialog" aria-label={`About ${elementBySymbol[item]?.name ?? item}`} onClick={() => selectElement(item)}>
            <i aria-hidden="true" style={{ background: `#${(atomColors[item] ?? 0xe9f2fa).toString(16).padStart(6, "0")}` }} />{item}
          </button>)}
        </div>
      </section>

      <dl className={styles.facts}>
        {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>

      <div className={styles.moreRow}>
        <button className={styles.more} onClick={() => setShowInfo(true)} aria-haspopup="dialog">Show more</button>
        {reference && <Link className={styles.edit} href={`/en/simulations/molecule-builder-3d#molecule=${reference.slug}`}>
          <BuilderIcon name="attach" /> Edit in Builder
        </Link>}
      </div>

      <ElementSheet symbol={element ? element.symbol : null} locale="en" onClose={() => selectElement(null)} />

      <AppSheet open={showInfo} title={`${title} · ${subtitle}`} onClose={() => setShowInfo(false)} tall={!solid}>
        <div className={styles.about}>
          {solid ? <>
            <p className={styles.lead}>{solid.note}</p>
            <dl className={styles.aboutFacts}>
              <div><dt>Structure type</dt><dd>{solid.family}</dd></div>
              <div><dt>Elements</dt><dd>{solid.elements.join(", ")}</dd></div>
            </dl>
            <h3>Spacing</h3>
            <ul>{solid.distances.map((d) => <li key={d}>{d}</li>)}</ul>
            <p className={styles.source}>Model is simplified and not to scale.</p>
          </> : reference && <>
            {info?.lead && <p className={styles.lead}>{info.lead}</p>}
            <dl className={styles.aboutFacts}>
              <div><dt>Electron geometry</dt><dd>{reference.electronGeometry}</dd></div>
              <div><dt>AXE class</dt><dd>{reference.axe}</dd></div>
              <div><dt>Bonding pairs</dt><dd>{reference.bondingPairs}</dd></div>
              <div><dt>Lone pairs on {reference.center}</dt><dd>{reference.lonePairs}</dd></div>
              {reference.hybridization && <div><dt>Hybridization</dt><dd>{reference.hybridization}</dd></div>}
              <div><dt>Polarity</dt><dd>{reference.polarity === "Ion" ? "Ion (charged)" : reference.polarity}</dd></div>
            </dl>
            {info === undefined ? <p className={styles.source} role="status">Loading…</p> : info && <>
              <h3>Why {reference.shape.toLowerCase()}?</h3>
              <p>{info.why}</p>
              {info.lewis && <><h3>Lewis structure</h3><ol>{info.lewis.steps.map((step) => <li key={step}>{step}</li>)}</ol></>}
              <h3>Polarity</h3>
              <p>{info.polarity}</p>
              {info.about && <><h3>In real life</h3><p>{info.about.text} {info.about.state}</p></>}
            </>}
          </>}
        </div>
      </AppSheet>

      <AppSheet open={picking} title="Choose a molecule" onClose={() => setPicking(false)} tall>
        <MoleculePicker label="Molecules and solids" value={index} onChange={(next) => { setIndex(next); setPicking(false); }} />
      </AppSheet>
    </div>
  );
}
