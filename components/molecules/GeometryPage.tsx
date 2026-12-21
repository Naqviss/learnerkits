"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import styles from "./moleculeLibrary.module.css";

function Loader() {
  return <div className={styles.loader} role="status" aria-live="polite"><img className="brandLogo" src="/learnerkits-logo.svg" width="178" height="38" alt="LearnerKits" /><span className={styles.spinner} aria-hidden="true" /><span>Loading molecules…</span></div>;
}
// Loaded on demand (the 3D view pulls in three.js), with the loader showing meanwhile.
const GeometryLab = dynamic(() => import("@/components/subjects/chemistry/GeometryLab").then((m) => m.GeometryLab), { loading: Loader });
const MoleculeScreen = dynamic(() => import("./MoleculeScreen").then((m) => m.MoleculeScreen), { loading: Loader });

const opensModel = () => /(^|&)(molecule|library|solid)=/.test(window.location.hash.slice(1)) || /[?&](molecule|library|solid)=/.test(window.location.search);

/**
 * The Molecular Geometry page: the molecule library (with compare and reactions tabs) until a molecule is chosen,
 * then that molecule's 3D structure. The address bar hash decides, so a card is a plain link and back works.
 */
export function GeometryPage() {
  const [model, setModel] = useState<boolean | null>(null);
  useEffect(() => {
    const read = () => setModel(opensModel());
    read();
    window.addEventListener("hashchange", read);
    window.addEventListener("popstate", read);
    return () => { window.removeEventListener("hashchange", read); window.removeEventListener("popstate", read); };
  }, []);
  if (model === null) return <Loader />;
  return <div className="moleculeKit">{model ? <GeometryLab /> : <MoleculeScreen />}</div>;
}
