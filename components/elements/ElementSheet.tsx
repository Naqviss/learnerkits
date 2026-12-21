"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { AppSheet } from "@/components/app/AppSheet";
import { BuilderIcon } from "@/components/subjects/chemistry/builder/BuilderIcon";
import { moleculeReferences } from "@/lib/seo/molecules";
import { elementBySymbol, familyColors, neutralValences } from "@/lib/simulations/chemistry/elements";
import styles from "./periodicTable.module.css";

type Element = (typeof elementBySymbol)[string];

const fBlock = (e: Element) => e.family === "Lanthanide" || e.family === "Actinide";
export const block = (e: Element) => fBlock(e) ? "f" : e.symbol === "He" || e.column <= 2 ? "s" : e.column >= 13 ? "p" : "d";
// Valence electrons are only a single, well-defined number for main-group elements.
export const valence = (e: Element) => fBlock(e) || (e.column >= 3 && e.column <= 12) ? undefined : e.symbol === "He" ? 2 : e.column <= 2 ? e.column : e.column - 10;

/** One element's facts and the kit's molecules that contain it. Used by the Periodic table and Geometry screens. */
export function ElementSheet({ symbol, locale, onClose, onCompare }: { symbol: string | null; locale: string; onClose: () => void; onCompare?: (symbol: string) => void }) {
  const element = symbol ? elementBySymbol[symbol] : undefined;
  const molecules = element ? moleculeReferences.filter((m) => m.center === element.symbol || m.outer === element.symbol) : [];
  return (
      <AppSheet open={!!element} title={element ? element.name : ""} onClose={onClose} tall={molecules.length > 3}>
        {element && <div className={styles.detail}>
          <div className={styles.tile} style={{ "--tone": familyColors[element.family] } as CSSProperties}>
            <small>{element.number}</small><strong>{element.symbol}</strong><span>{element.name}</span>
          </div>
          <dl className={styles.facts}>
            <div><dt>Atomic number</dt><dd>{element.number}</dd></div>
            <div><dt>Family</dt><dd>{element.family}</dd></div>
            <div><dt>Period</dt><dd>{element.period}</dd></div>
            <div><dt>Group</dt><dd>{fBlock(element) ? "—" : element.column}</dd></div>
            <div><dt>Block</dt><dd>{block(element)}-block</dd></div>
            {valence(element) !== undefined && <div><dt>Valence electrons</dt><dd>{valence(element)}</dd></div>}
            {neutralValences[element.symbol] && <div><dt>Usual bonds (neutral)</dt><dd>{neutralValences[element.symbol].join(" or ")}</dd></div>}
          </dl>

          <h3>{molecules.length ? `In ${molecules.length} molecule${molecules.length === 1 ? "" : "s"} in this app` : "Molecules"}</h3>
          {molecules.length ? <ul className={styles.molecules}>
            {molecules.map((m) => <li key={m.slug}><Link href={`/${locale}/simulations/molecular-geometry-3d#molecule=${m.slug}`}>
              <b>{m.formula}</b><span>{m.name}<small>{m.shape}</small></span><i aria-hidden="true">›</i>
            </Link></li>)}
          </ul> : <p className={styles.muted}>None of the app&apos;s 3D molecules contain {element.name.toLowerCase()} yet. You can still build with it.</p>}

          {onCompare && <button type="button" className={styles.compareButton} onClick={() => { onCompare(element.symbol); onClose(); }}>Compare {element.name} with another element</button>}
          <Link className={styles.build} href={`/${locale}/simulations/molecule-builder-3d#element=${element.symbol}`}>
            <BuilderIcon name="attach" /> Build with {element.name}
          </Link>
        </div>}
      </AppSheet>
  );
}
