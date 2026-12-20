import type { Structure } from "@/lib/simulations/chemistry/builder";
import { bondLengths } from "@/lib/simulations/chemistry/bondLengths";
import { molecules } from "@/lib/simulations/chemistry/model";
import { directionsFor } from "./MolecularScene";

// Single-bond covalent radii in Å (Cordero 2008), used only when no measured bond length is on file.
const radius: Record<string, number> = { H: .31, Be: .96, B: .84, C: .76, N: .71, O: .66, F: .57, Mg: 1.41, Al: 1.21, Si: 1.11, P: 1.07, S: 1.05, Cl: 1.02, Zn: 1.22, Ga: 1.22, Ge: 1.20, As: 1.19, Se: 1.20, Br: 1.20, Cd: 1.44, Sn: 1.39, Sb: 1.39, Te: 1.38, I: 1.39, Xe: 1.40, Hg: 1.32 };
const fallback = (a: string, b: string) => (radius[a] ?? 1.3) + (radius[b] ?? 1.3);

/** Rebuilds one of the library molecules as an editable Builder structure: the same bond directions as the 3D model, in Å. */
export function structureFromMolecule(index: number): Structure | undefined {
  const m = molecules[index];
  if (!m) return undefined;
  const directions = directionsFor(m.count, m.lone, m.angle);
  const known = bondLengths[m.formula];
  const sixDomains = m.count + m.lone === 6;
  // Same test the scene uses to label axial and equatorial bonds (apical bond opposite the lone pair at 6 domains).
  const isAxial = (d: { x: number; y: number }) => sixDomains ? m.lone === 1 && d.x < -.9 : Math.abs(d.y) > .9;
  const length = (d: { x: number; y: number }) => {
    if (known?.pm !== undefined) return known.pm / 100;
    if (known) return (isAxial(d) ? known.axial : known.equatorial) / 100;
    return fallback(m.center, m.outer);
  };
  const round = (n: number) => Math.round(n * 1000) / 1000;
  return {
    atoms: [
      { id: 1, element: m.center, position: [0, 0, 0], charge: 0 },
      ...directions.map((d, i) => ({ id: i + 2, element: m.outer, position: [round(d.x * length(d)), round(d.y * length(d)), round(d.z * length(d))] as [number, number, number], charge: 0 })),
    ],
    bonds: directions.map((_, i) => ({ a: 1, b: i + 2, order: m.order as 1 | 2 | 3 })),
  };
}
