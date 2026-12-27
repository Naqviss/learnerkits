"use client";

import { useEffect, useRef, useState } from "react";
import { AppSheet } from "@/components/app/AppSheet";
import type { MoleculeDetails } from "@/lib/seo/molecule-details";
import { angleShort, getMoleculeReference, moleculeReferences } from "@/lib/seo/molecules";
import { bondLengthShort } from "@/lib/simulations/chemistry/bondLengths";
import { moleculeName, molecules } from "@/lib/simulations/chemistry/model";
import { solidStructures } from "@/lib/simulations/chemistry/solidStructures";
import { elementBySymbol } from "@/lib/simulations/chemistry/elements";
import Link from "next/link";
import { BuilderIcon } from "./builder/BuilderIcon";
import { ElementSheet } from "@/components/elements/ElementSheet";
import { atomColors, MolecularScene } from "./MolecularScene";
import { BuilderScene, type SceneActions } from "./builder/BuilderScene";
import { formula, subscript } from "@/lib/simulations/chemistry/builder";
import { structureInfo } from "@/lib/simulations/chemistry/structureInfo";
import { atomCounts, knownMolecules, molarMass, properties } from "@/lib/simulations/chemistry/kit";
import styles from "./geometry.module.css";

const shapeDescriptions: Record<string, string> = {
  Linear: "The atoms form a straight line.",
  Bent: "The two outer atoms form a V around the center.",
  "Trigonal planar": "Three outer atoms form a flat triangle around the center.",
  "Trigonal pyramidal": "Three outer atoms form the base of a small pyramid, with the central atom at the tip.",
  Tetrahedral: "Four outer atoms point toward the corners of a 3D shape with four triangular faces.",
  "Trigonal bipyramidal": "Three outer atoms form a triangle around the center. One sits above it and one below it.",
  Seesaw: "Two outer atoms sit almost opposite each other. The other two stick out to the sides.",
  "T-shaped": "Two outer atoms sit almost opposite each other. The third sticks out to the side, forming a T.",
  Octahedral: "Four outer atoms form a square around the center. One sits above it and one below it.",
  "Square pyramidal": "Four outer atoms form a square around the center. A fifth sits above the square.",
  "Square planar": "Four outer atoms form a flat square around the center.",
};

const shapeNotes: Record<string, string> = {
  "AX₄E": "The lone pair sits in one of the three positions around the middle, where it has more room.",
  "AX₃E₂": "Both lone pairs sit around the middle, leaving two bonds above and below and one to the side.",
  "AX₂E₃": "The three lone pairs spread out around the middle, leaving the bonds pointing in opposite directions.",
  "AX₄E₂": "The two lone pairs sit on opposite sides of the center, leaving the four bonds in a flat square.",
};

const everydayExamples: Record<string, string> = {
  "H₂O": "Water falls as rain, freezes into ice, and dissolves many substances, including table salt.",
  "CO₂": "You breathe out carbon dioxide. Plants use it to make sugars, and it gives fizzy drinks their bubbles.",
  "CH₄": "Methane is the main part of natural gas. It is used for heating and generating electricity.",
  "NH₃": "Ammonia is used to make fertilizers that provide nitrogen to plants.",
  "O₃": "High in the atmosphere, ozone blocks much of the Sun’s harmful ultraviolet light. Near the ground, it is an air pollutant.",
  "CO₃²⁻": "Carbonate ions are part of calcium carbonate, which is found in limestone and many shells.",
  "NO₃⁻": "Nitrate ions supply nitrogen to plants and are found in many fertilizers.",
  "NH₄⁺": "Ammonium ions are found in many fertilizers. Plants can take them up as a source of nitrogen.",
  "SF₆": "Sulfur hexafluoride is used to insulate some high-voltage electrical equipment.",
};

export function GeometryLab() {
  const [index, setIndex] = useState(0);
  const [resetKey, setResetKey] = useState(0);
  const [libKey, setLibKey] = useState<string | null>(null);
  const scene = useRef<SceneActions>(null);
  const [symbol, selectElement] = useState<string | null>(null);
  const element = symbol ? elementBySymbol[symbol] : undefined;
  const [showInfo, setShowInfo] = useState(false);
  const [details, setDetails] = useState<Record<string, MoleculeDetails | null>>({});

  useEffect(() => {
    const selectLinkedMolecule = () => {
      const hash = new URLSearchParams(window.location.hash.slice(1));
      const search = new URLSearchParams(window.location.search);
      const solidLayout = hash.get("solid") ?? search.get("solid");
      const solidName = hash.get("name");
      const solidIndex = solidStructures.findIndex((structure) => structure.layout === solidLayout && (!solidName || structure.name === solidName));
      if (solidIndex >= 0) {
        setIndex(molecules.length + solidIndex);
        setResetKey((key) => key + 1);
        return;
      }
      // A library molecule with no shapes-chart entry (#library=Caffeine) opens as a plain 3D structure.
      const libraryKey = hash.get("library") ?? search.get("library");
      if (libraryKey && knownMolecules.some((m) => m.key === libraryKey)) { setLibKey(libraryKey); setResetKey((key) => key + 1); return; }
      setLibKey(null);
      const slug = hash.get("molecule") ?? search.get("molecule");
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

  const lib = libKey ? knownMolecules.find((m) => m.key === libKey) : undefined;
  const libProps = lib ? properties(lib.structure) : null;
  const libInfo = lib && showInfo ? structureInfo(lib.structure, lib.key) : null;
  const molecule = molecules[index] ?? molecules[0];
  const title = lib ? subscript(formula(lib.structure)) : solid ? solid.formula : molecule.formula;
  const subtitle = lib ? lib.name : solid ? solid.name : moleculeName(molecule.formula);
  const facts = lib && libProps ? [
    ["Molar mass", libProps.mass === null ? "—" : `${libProps.mass.toFixed(2)} g/mol`],
    ["Atoms", String(libProps.atoms)],
    ["Bonds", `${libProps.bonds} (${libProps.single} single${libProps.double ? `, ${libProps.double} double` : ""}${libProps.triple ? `, ${libProps.triple} triple` : ""})`],
    ["Family", lib.family ?? lib.group ?? "—"],
  ] : solid ? [
    ["Type", solid.family],
    ["Spacing", solid.distances.join(" · ")],
  ] : [
    ["Shape", molecule.shape],
    ["Bond angle", `${molecule.angle}°`],
    ["Bond length", bondLengthShort(molecule.formula) ?? "—"],
    ["Lone pairs", String(molecule.lone)],
  ];
  const symbols = lib ? Object.keys(atomCounts(lib.structure)) : solid?.elements ?? [...new Set([molecule.center, molecule.outer])];

  return (
    <div className={styles.page}>
      <header className={styles.appBar}>
        <h2>Molecule</h2>
        <button className={styles.textButton} onClick={() => { if (lib) scene.current?.fit(); else { setIndex(0); setResetKey((key) => key + 1); } }}>Reset</button>
      </header>

      <div className={styles.colTop}>
      <div className={styles.switchRow}>
        <a className={styles.switcher} href="/en/simulations/molecular-geometry-3d" onClick={(e) => { e.preventDefault(); history.pushState(null, "", window.location.pathname); window.dispatchEvent(new HashChangeEvent("hashchange")); }}>
          <span><strong>{title}</strong><small>{subtitle}</small></span>
          <span className={styles.change}>All molecules <span aria-hidden="true">›</span></span>
        </a>

      </div>

      </div>
      <div className={styles.colMain}>
      <section className={`kitStage ${styles.stage}`} aria-label="3D model">
        {lib
          ? <BuilderScene ref={scene} fitKey={resetKey} structure={lib.structure} selected={null} measured={[]} representation="Ball & stick" labels={false} rotate={!element} moveAtoms={false} onMove={() => {}} onPick={(id) => { const atom = lib.structure.atoms.find((a) => a.id === id); if (atom) selectElement(atom.element); }} onBond={() => {}} />
          : <MolecularScene molecule={solid ? 0 : index} structure={solid} onElementSelect={selectElement} paused={Boolean(element)} resetKey={resetKey} rotateByDefault />}
        <div className={styles.colours} role="group" aria-label="Element details">
          {symbols.map((item) => <button key={item} aria-haspopup="dialog" aria-label={`About ${elementBySymbol[item]?.name ?? item}`} onClick={() => selectElement(item)}>
            <i aria-hidden="true" style={{ background: `#${(atomColors[item] ?? 0xe9f2fa).toString(16).padStart(6, "0")}` }} />{item}
          </button>)}
        </div>
      </section>
      </div>

      <div className={styles.colSide2}>
      <dl className={styles.facts}>
        {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>

      <div className={styles.moreRow}>
        <button className={styles.more} onClick={() => setShowInfo(true)} aria-haspopup="dialog">Show more</button>
        {(reference || lib) && <Link className={styles.edit} href={lib ? `/en/simulations/molecule-builder-3d#molecule=${encodeURIComponent(lib.key)}` : `/en/simulations/molecule-builder-3d#molecule=${reference!.slug}`}>
          <BuilderIcon name="attach" /> Edit in Builder
        </Link>}
      </div>
      </div>

      <ElementSheet symbol={element ? element.symbol : null} locale="en" onClose={() => selectElement(null)} />

      <AppSheet open={showInfo} title={`${title} · ${subtitle}`} onClose={() => setShowInfo(false)} tall={!solid && !lib}>
        <div className={styles.about}>
          {lib && libProps ? <>
            {lib.fact && <p className={styles.lead}>{lib.fact}</p>}
            <dl className={styles.aboutFacts}>
              <div><dt>Formula</dt><dd>{title}</dd></div>
              <div><dt>Family</dt><dd>{lib.family ?? lib.group ?? "—"}</dd></div>
              <div><dt>Elements</dt><dd>{symbols.join(", ")}</dd></div>
              <div><dt>Charge</dt><dd>{libProps.charge}</dd></div>
            </dl>
            {lib.tip && <><h3>How to recognise it</h3><p>{lib.tip}</p></>}
            {libInfo && <>
              <h3>Built from</h3>
              <ul>{libInfo.composition.map((c) => <li key={c.symbol}>{c.name}: {c.count} {c.count === 1 ? "atom" : "atoms"}, {c.percent.toFixed(1)}% of the mass</li>)}</ul>
              <h3>Structure</h3>
              <ul>
                <li>{libInfo.groups.length ? `Functional groups: ${libInfo.groups.join(", ")}` : "No functional group (no C=O, OH, NH or similar)"}</li>
                <li>{libInfo.rings === 0 ? "No rings" : `${libInfo.rings} ${libInfo.rings === 1 ? "ring" : "rings"}`}</li>
                {libInfo.unsaturation !== null && <li>Degrees of unsaturation: {libInfo.unsaturation} (rings plus double bonds, a triple bond counting two)</li>}
              </ul>
              {libInfo.isomers.length > 0 && <>
                <h3>Same formula, different molecule</h3>
                <p>{libInfo.isomers.slice(0, 8).join(", ")}{libInfo.isomers.length > 8 ? ` and ${libInfo.isomers.length - 8} more` : ""} share the formula {title} but join their atoms differently, so they behave differently.</p>
              </>}
            </>}
            <p>This model shows which atoms are bonded to which. Bond lengths and angles are tidied for viewing, not measured, and mirror-image forms look the same. Drag to turn it; tap an atom to read about its element.</p>
          </> : solid ? <>
            <p className={styles.lead}>{solid.note}</p>
            <dl className={styles.aboutFacts}>
              <div><dt>Structure type</dt><dd>{solid.family}</dd></div>
              <div><dt>Elements</dt><dd>{solid.elements.join(", ")}</dd></div>
            </dl>
            <h3>How far apart are the particles?</h3>
            <ul>{solid.distances.map((d) => <li key={d}>{d}</li>)}</ul>
            <p>These distances use picometers (pm), a unit for very small lengths. The 3D model is simplified.</p>
          </> : reference && <>
            <section>
              <h3>What does it look like?</h3>
              <p>{shapeDescriptions[reference.shape]}</p>
              <dl className={styles.aboutFacts}>
                <div><dt>Shape</dt><dd>{reference.shape}</dd></div>
                <div><dt>Bond angle</dt><dd>{angleShort(reference)}</dd></div>
              </dl>
            </section>

            <section>
              <h3>Why does it have this shape?</h3>
              <p>{elementBySymbol[reference.center]?.name ?? reference.center} ({reference.center}) is the central atom. It is bonded to {reference.bondingPairs} outer atoms and has {reference.lonePairs} lone {reference.lonePairs === 1 ? "pair" : "pairs"}.</p>
              <p>{reference.lonePairs
                ? <>A lone pair is two electrons that stay on one atom. Lone pairs take up space around the center and affect where the bonds point. {shapeNotes[reference.axe]}</>
                : "With no lone pairs on the center, the bonds spread out around it."}</p>
            </section>

            <section>
              <h3>{reference.isIon ? "What charge does it have?" : "Is it polar?"}</h3>
              <p>{reference.isIon
                ? `${reference.formula} has an overall ${reference.formula.endsWith("⁺") ? "positive" : "negative"} charge. A group of bonded atoms with an overall charge is called a polyatomic ion.`
                : reference.polarity === "Polar"
                  ? "Yes. The bonds pull on electrons unevenly, and the shape keeps those pulls from balancing. This leaves one side slightly negative and another slightly positive."
                  : "It is nonpolar. The bonds point in directions that balance any pulls on the electrons, so the molecule has no overall positive or negative end."}</p>
            </section>

            {info === undefined && <p className={styles.source} role="status">Loading more details…</p>}
            {info?.about && <section>
              <h3>In real life</h3>
              {everydayExamples[reference.formula] && <p>{everydayExamples[reference.formula]}</p>}
              {!reference.isIon && <p>{info.about.state}</p>}
              <details>
                <summary>Read more about {reference.name}</summary>
                <p>{info.about.text}</p>
              </details>
            </section>}

            {info?.lewis && <details>
              <summary>How to draw it (Lewis structure)</summary>
              <p>A Lewis structure uses lines for bonds and dots for lone pairs. Start by counting the electrons in the atoms’ outer shells, called valence electrons.</p>
              <ol>{info.lewis.steps.map((step) => <li key={step}>{step}</li>)}</ol>
            </details>}
            <details>
              <summary>Classroom terms</summary>
              <dl className={styles.aboutFacts}>
                <div><dt>Electron geometry</dt><dd>{reference.electronGeometry}</dd></div>
                <div><dt>VSEPR code</dt><dd>{reference.axe}</dd></div>
                {reference.hybridization && <div><dt>Hybridization</dt><dd>{reference.hybridization}</dd></div>}
              </dl>
              <p>Electron geometry counts both bonds and lone pairs. The shape describes the positions of the atoms. In the VSEPR code, A is the center, X stands for bonded atoms, and E stands for lone pairs on the center.</p>
            </details>
          </>}
        </div>
      </AppSheet>

    </div>
  );
}
