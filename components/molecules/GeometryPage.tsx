"use client";

import { useEffect, useState } from "react";
import { GeometryLab } from "@/components/subjects/chemistry/GeometryLab";
import { MoleculeScreen } from "./MoleculeScreen";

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
  if (model === null) return null;
  return <div className="moleculeKit">{model ? <GeometryLab /> : <MoleculeScreen />}</div>;
}
