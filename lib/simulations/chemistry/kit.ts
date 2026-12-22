import { elementBySymbol } from './elements';
import { fromSmiles, libraryEntries } from './library';
import { moleculeFacts } from './facts';
import { MAX_ATOMS, addAtom, bondSum, atomGuide, builderPresets, connect, fillHydrogens, formula, fragments, type Position, type Structure } from './builder';

// Pure helpers for the Molecule Kit: names, properties, checks, challenges, reactions, file import.

/** Standard atomic weights (IUPAC abridged, g/mol) for the elements the kit builds most. Others are left out on purpose. */
export const atomicMass: Record<string, number> = {
  H: 1.008, He: 4.0026, Li: 6.94, Be: 9.0122, B: 10.81, C: 12.011, N: 14.007, O: 15.999, F: 18.998, Ne: 20.180,
  Na: 22.990, Mg: 24.305, Al: 26.982, Si: 28.085, P: 30.974, S: 32.06, Cl: 35.45, Ar: 39.948, K: 39.098, Ca: 40.078,
  Sc: 44.956, Ti: 47.867, V: 50.942, Cr: 51.996, Mn: 54.938, Fe: 55.845, Co: 58.933, Ni: 58.693, Cu: 63.546, Zn: 65.38,
  Ga: 69.723, Ge: 72.630, As: 74.922, Se: 78.971, Br: 79.904, Kr: 83.798, Rb: 85.468, Sr: 87.62, Ag: 107.87, Sn: 118.71,
  I: 126.90, Xe: 131.29, Cs: 132.91, Ba: 137.33, W: 183.84, Pt: 195.08, Au: 196.97, Hg: 200.59, Pb: 207.2, U: 238.03,
};

/** Molar mass in g/mol, or null if any element's weight is not on file. */
export function molarMass(s: Structure): number | null {
  if (!s.atoms.length) return null;
  let total = 0;
  for (const a of s.atoms) { const m = atomicMass[a.element]; if (m === undefined) return null; total += m; }
  return total;
}

export function atomCounts(s: Structure) {
  const counts: Record<string, number> = {};
  for (const a of s.atoms) counts[a.element] = (counts[a.element] ?? 0) + 1;
  return counts;
}

export function properties(s: Structure) {
  const orders = { single: 0, double: 0, triple: 0 };
  for (const b of s.bonds) orders[b.order === 1 ? 'single' : b.order === 2 ? 'double' : 'triple']++;
  return {
    formula: formula(s), atoms: s.atoms.length, bonds: s.bonds.length, ...orders,
    charge: s.atoms.reduce((n, a) => n + a.charge, 0), pieces: fragments(s), mass: molarMass(s),
  };
}

// ---- Matching one structure against another (element + bond order graph; geometry is ignored) ----

export function sameMolecule(a: Structure, b: Structure): boolean {
  if (a.atoms.length !== b.atoms.length || a.bonds.length !== b.bonds.length) return false;
  if (a.atoms.some((x) => x.charge) || b.atoms.some((x) => x.charge)) return false;
  const n = a.atoms.length;
  if (!n) return false;
  const build = (s: Structure) => {
    const index = new Map(s.atoms.map((x, i) => [x.id, i]));
    const order: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
    for (const e of s.bonds) { const i = index.get(e.a)!, j = index.get(e.b)!; order[i][j] = order[j][i] = e.order * 2; }
    // A six-membered ring of C/N atoms with alternating single and double bonds is aromatic: both
    // Kekulé drawings of it are the same molecule, so those bonds all count as "one and a half".
    const heavy = (i: number) => s.atoms[i].element === 'C' || s.atoms[i].element === 'N';
    const walk = (path: number[]) => {
      const last = path[path.length - 1];
      if (path.length === 6) {
        if (!order[last][path[0]] || !heavy(last)) return;
        const bondOrders = path.map((v, k) => order[v][path[(k + 1) % 6]]);
        if (bondOrders.every((o, k) => o === (k % 2 ? 4 : 2)) || bondOrders.every((o, k) => o === (k % 2 ? 2 : 4)))
          path.forEach((v, k) => aromatic.push([v, path[(k + 1) % 6]]));
        return;
      }
      for (let nxt = path[0] + 1; nxt < n; nxt++) if (order[last][nxt] && heavy(nxt) && !path.includes(nxt)) walk([...path, nxt]);
    };
    const aromatic: [number, number][] = [];
    for (let i = 0; i < n; i++) if (heavy(i)) walk([i]);
    for (const [i, j] of aromatic) order[i][j] = order[j][i] = 3;
    const degree = order.map((row) => row.reduce((c, v) => c + (v ? 1 : 0), 0) * 10 + row.reduce((c, v) => c + v, 0));
    return { order, degree, element: s.atoms.map((x) => x.element) };
  };
  const A = build(a), B = build(b);
  const key = (g: typeof A, i: number) => `${g.element[i]}:${g.degree[i]}`;
  const countKeys = (g: typeof A) => Object.entries(Array.from({ length: n }, (_, i) => key(g, i)).reduce<Record<string, number>>((m, k) => ({ ...m, [k]: (m[k] ?? 0) + 1 }), {})).sort().join('|');
  if (countKeys(A) !== countKeys(B)) return false;
  const map = Array<number>(n).fill(-1), used = Array<boolean>(n).fill(false);
  const place = (i: number): boolean => {
    if (i === n) return true;
    for (let j = 0; j < n; j++) {
      if (used[j] || key(A, i) !== key(B, j)) continue;
      let ok = true;
      for (let k = 0; k < i && ok; k++) if (A.order[i][k] !== B.order[j][map[k]]) ok = false;
      if (!ok) continue;
      map[i] = j; used[j] = true;
      if (place(i + 1)) return true;
      used[j] = false; map[i] = -1;
    }
    return false;
  };
  return place(0);
}

// ---- Known molecules (names, challenges, reactions) ----

const mk = (atoms: [string, number, number, number][], bonds: [number, number, 1 | 2 | 3][]): Structure => ({
  atoms: atoms.map(([element, x, y, z], i) => ({ id: i + 1, element, position: [x, y, z] as Position, charge: 0 })),
  bonds: bonds.map(([a, b, order]) => ({ a, b, order })),
});
const preset = (name: string) => builderPresets.find((p) => p.name === name)!.structure;

export type KnownMolecule = { key: string; name: string; structure: Structure; group?: string; fact?: string; family?: string; tip?: string };
export const knownMolecules: KnownMolecule[] = [
  ...builderPresets.map((p) => ({ key: p.name, name: p.name, structure: p.structure, group: 'Starters' })),
  { key: 'Hydrogen', name: 'Hydrogen', structure: mk([['H', -.37, 0, 0], ['H', .37, 0, 0]], [[1, 2, 1]]) },
  { key: 'Oxygen', name: 'Oxygen', structure: mk([['O', -.6, 0, 0], ['O', .6, 0, 0]], [[1, 2, 2]]) },
  { key: 'Chlorine', name: 'Chlorine', structure: mk([['Cl', -1, 0, 0], ['Cl', 1, 0, 0]], [[1, 2, 1]]) },
  { key: 'Hydrogen chloride', name: 'Hydrogen chloride', structure: mk([['H', -.64, 0, 0], ['Cl', .64, 0, 0]], [[1, 2, 1]]) },
  { key: 'Hydrogen peroxide', name: 'Hydrogen peroxide', structure: mk([['O', -.73, 0, 0], ['O', .73, 0, 0], ['H', -1.1, .9, .3], ['H', 1.1, -.9, .3]], [[1, 2, 1], [1, 3, 1], [2, 4, 1]]) },
  { key: 'Ethane', name: 'Ethane', structure: mk([['C', -.77, 0, 0], ['C', .77, 0, 0], ['H', -1.16, 1.03, 0], ['H', -1.16, -.51, .89], ['H', -1.16, -.51, -.89], ['H', 1.16, -1.03, 0], ['H', 1.16, .51, -.89], ['H', 1.16, .51, .89]], [[1, 2, 1], [1, 3, 1], [1, 4, 1], [1, 5, 1], [2, 6, 1], [2, 7, 1], [2, 8, 1]]) },
  { key: 'Methanol', name: 'Methanol', structure: mk([['C', -.37, 0, 0], ['O', 1.05, 0, 0], ['H', 1.37, .9, 0], ['H', -.74, 1.03, 0], ['H', -.74, -.51, .89], ['H', -.74, -.51, -.89]], [[1, 2, 1], [2, 3, 1], [1, 4, 1], [1, 5, 1], [1, 6, 1]]) },
];


// ---- Extra molecules: each one is a challenge target and is also recognised by name ----

type Step = [element: string, parent: number, order: 1 | 2 | 3]; // parent is a 1-based atom number, 0 for the first atom
/** Builds a skeleton atom by atom, closes any rings, then fills the hydrogens each atom still needs. */
function skeleton(steps: Step[], closures: [number, number, 1 | 2 | 3][] = []): Structure {
  let s: Structure = { atoms: [], bonds: [] };
  for (const [el, parent, order] of steps) s = addAtom(s, el, parent ? parent : null, order);
  for (const [a, b, order] of closures) s = connect(s, a, b, order);
  // A ring closed after the chain was placed leaves one long bond: pull the skeleton into shape first.
  return closures.length ? relax(fillHydrogens(relax(s))) : fillHydrogens(s);
}

/**
 * Tidies coordinates with a small spring model: bonded atoms pull to a typical bond length and
 * every other pair pushes apart. Only the picture changes; atoms and bonds stay the same.
 * Deterministic, so the same molecule always looks the same. Illustrative, not energy-minimised.
 */
export function relax(s: Structure, steps = 300): Structure {
  const n = s.atoms.length;
  if (n < 3) return s;
  const index = new Map(s.atoms.map((a, i) => [a.id, i]));
  const pos = s.atoms.map((a) => [...a.position]);
  const isH = s.atoms.map((a) => a.element === 'H');
  const bonded = new Set<number>();
  const springs = s.bonds.map((b) => {
    const i = index.get(b.a)!, j = index.get(b.b)!;
    bonded.add(i * n + j); bonded.add(j * n + i);
    return { i, j, length: isH[i] || isH[j] ? 1.1 : b.order === 3 ? 1.2 : b.order === 2 ? 1.34 : 1.5 };
  });
  for (let step = 0; step < steps; step++) {
    const rate = 0.2 * (1 - step / steps) + 0.02;
    const force = pos.map(() => [0, 0, 0]);
    for (const { i, j, length } of springs) {
      const d = [0, 1, 2].map((k) => pos[j][k] - pos[i][k]), dist = Math.hypot(...d) || 1e-6, f = (dist - length) / dist;
      for (let k = 0; k < 3; k++) { force[i][k] += d[k] * f; force[j][k] -= d[k] * f; }
    }
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      if (bonded.has(i * n + j)) continue;
      const reach = isH[i] && isH[j] ? 1.9 : isH[i] || isH[j] ? 2.2 : 2.5;
      const d = [0, 1, 2].map((k) => pos[j][k] - pos[i][k]), dist = Math.hypot(...d) || 1e-6;
      if (dist >= reach) continue;
      const f = 0.35 * (reach - dist) / dist;
      for (let k = 0; k < 3; k++) { force[i][k] -= d[k] * f; force[j][k] += d[k] * f; }
    }
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) pos[i][k] += Math.max(-.3, Math.min(.3, force[i][k] * rate));
  }
  const centre = [0, 1, 2].map((k) => pos.reduce((sum, p) => sum + p[k], 0) / n);
  return { ...s, atoms: s.atoms.map((a, i) => ({ ...a, position: pos[i].map((v, k) => Math.round((v - centre[k]) * 1000) / 1000) as Position })) };
}
/** A flat ring of n atoms (bond orders alternate when `aromatic`), then hydrogens and optional substituents. */
function ring(n: number, aromatic: boolean, subs: Step[] = []): Structure {
  const radius = 1.4 * (n <= 3 ? .6 : 1);
  let s: Structure = {
    atoms: Array.from({ length: n }, (_, i) => ({ id: i + 1, element: 'C', position: [radius * Math.cos(2 * Math.PI * i / n), radius * Math.sin(2 * Math.PI * i / n), 0] as Position, charge: 0 })),
    bonds: Array.from({ length: n }, (_, i) => ({ a: i + 1, b: (i + 1) % n + 1, order: (aromatic && i % 2 === 0 ? 2 : 1) as 1 | 2 | 3 })),
  };
  for (const [el, parent, order] of subs) s = addAtom(s, el, parent, order);
  return fillHydrogens(s);
}
const chain = (...els: string[]): Step[] => els.map((el, i) => [el, i, 1]);

type Extra = { name: string; group: string; task: string; hint: string; structure: Structure };
const extras: Extra[] = [
  // Halogen and small hydrides
  { name: 'Hydrogen fluoride', group: 'Hydrides and halogens', task: 'Make HF: one hydrogen bonded to one fluorine.', hint: 'Fluorine forms just 1 bond, like hydrogen.', structure: skeleton([['F', 0, 1]]) },
  { name: 'Hydrogen bromide', group: 'Hydrides and halogens', task: 'Make HBr: one hydrogen bonded to one bromine.', hint: 'Bromine is a halogen, so it forms 1 bond.', structure: skeleton([['Br', 0, 1]]) },
  { name: 'Hydrogen iodide', group: 'Hydrides and halogens', task: 'Make HI: one hydrogen bonded to one iodine.', hint: 'Iodine is a halogen too: 1 bond.', structure: skeleton([['I', 0, 1]]) },
  { name: 'Hydrogen sulfide', group: 'Hydrides and halogens', task: 'Make H₂S: one sulfur with two hydrogens.', hint: 'Sulfur is below oxygen, so it forms 2 bonds like water.', structure: skeleton([['S', 0, 1]]) },
  { name: 'Phosphine', group: 'Hydrides and halogens', task: 'Make PH₃: one phosphorus with three hydrogens.', hint: 'Phosphorus is below nitrogen, so it forms 3 bonds like ammonia.', structure: skeleton([['P', 0, 1]]) },
  { name: 'Silane', group: 'Hydrides and halogens', task: 'Make SiH₄: one silicon with four hydrogens.', hint: 'Silicon is below carbon, so it forms 4 bonds like methane.', structure: skeleton([['Si', 0, 1]]) },
  { name: 'Borane', group: 'Hydrides and halogens', task: 'Make BH₃: one boron with three hydrogens.', hint: 'Boron forms 3 bonds.', structure: skeleton([['B', 0, 1]]) },
  { name: 'Fluorine', group: 'Hydrides and halogens', task: 'Make F₂: two fluorine atoms sharing one bond.', hint: 'Each F needs 1 bond, so bond them to each other.', structure: skeleton([['F', 0, 1], ['F', 1, 1]]) },
  { name: 'Bromine', group: 'Hydrides and halogens', task: 'Make Br₂: two bromine atoms sharing one bond.', hint: 'Same idea as chlorine: one single bond.', structure: skeleton([['Br', 0, 1], ['Br', 1, 1]]) },
  { name: 'Iodine', group: 'Hydrides and halogens', task: 'Make I₂: two iodine atoms sharing one bond.', hint: 'One single bond joins the two atoms.', structure: skeleton([['I', 0, 1], ['I', 1, 1]]) },
  // Hydrocarbons
  { name: 'Propane', group: 'Hydrocarbons', task: 'Make C₃H₈: a chain of three carbons, all single bonds.', hint: 'Bond C–C–C, then Fill H.', structure: skeleton(chain('C', 'C', 'C')) },
  { name: 'Butane', group: 'Hydrocarbons', task: 'Make C₄H₁₀: a straight chain of four carbons.', hint: 'Four carbons in a row, then Fill H.', structure: skeleton(chain('C', 'C', 'C', 'C')) },
  { name: 'Isobutane', group: 'Hydrocarbons', task: 'Make C₄H₁₀ with a branch: one carbon bonded to three other carbons.', hint: 'Put one carbon in the middle and attach three carbons to it.', structure: skeleton([['C', 0, 1], ['C', 1, 1], ['C', 1, 1], ['C', 1, 1]]) },
  { name: 'Propene', group: 'Hydrocarbons', task: 'Make C₃H₆: three carbons with one C=C double bond.', hint: 'Make the first bond double, the second single.', structure: skeleton([['C', 0, 1], ['C', 1, 2], ['C', 2, 1]]) },
  { name: 'Propyne', group: 'Hydrocarbons', task: 'Make C₃H₄: three carbons with one C≡C triple bond.', hint: 'A triple bond uses 3 of a carbon’s 4 bonds.', structure: skeleton([['C', 0, 1], ['C', 1, 3], ['C', 2, 1]]) },
  { name: 'Cyclopropane', group: 'Hydrocarbons', task: 'Make C₃H₆ as a ring: three carbons all bonded to each other.', hint: 'Bond C–C–C, then bond the last carbon back to the first.', structure: ring(3, false) },
  { name: 'Cyclohexane', group: 'Hydrocarbons', task: 'Make C₆H₁₂: a ring of six carbons with single bonds only.', hint: 'Close the ring, then Fill H. Each carbon gets two hydrogens.', structure: ring(6, false) },
  { name: 'Toluene', group: 'Hydrocarbons', task: 'Make C₇H₈: a benzene ring with one CH₃ group attached.', hint: 'Start from the benzene preset, then attach one carbon to a ring carbon.', structure: ring(6, true, [['C', 1, 1]]) },
  { name: 'Phenol', group: 'Hydrocarbons', task: 'Make C₆H₅OH: a benzene ring with one OH group.', hint: 'Attach an oxygen to one ring carbon, then Fill H.', structure: ring(6, true, [['O', 1, 1]]) },
  // Substituted methanes
  { name: 'Chloromethane', group: 'Halogen compounds', task: 'Make CH₃Cl: methane with one hydrogen swapped for chlorine.', hint: 'Bond Cl to C, then Fill H for the rest.', structure: skeleton([['C', 0, 1], ['Cl', 1, 1]]) },
  { name: 'Bromomethane', group: 'Halogen compounds', task: 'Make CH₃Br: carbon with one bromine and three hydrogens.', hint: 'Bond Br to C, then Fill H.', structure: skeleton([['C', 0, 1], ['Br', 1, 1]]) },
  { name: 'Dichloromethane', group: 'Halogen compounds', task: 'Make CH₂Cl₂: carbon with two chlorines and two hydrogens.', hint: 'Attach two Cl to one carbon, then Fill H.', structure: skeleton([['C', 0, 1], ['Cl', 1, 1], ['Cl', 1, 1]]) },
  { name: 'Chloroform', group: 'Halogen compounds', task: 'Make CHCl₃: carbon with three chlorines and one hydrogen.', hint: 'Attach three Cl to carbon; one H fills the last bond.', structure: skeleton([['C', 0, 1], ['Cl', 1, 1], ['Cl', 1, 1], ['Cl', 1, 1]]) },
  { name: 'Carbon tetrachloride', group: 'Halogen compounds', task: 'Make CCl₄: carbon bonded to four chlorines and no hydrogen.', hint: 'Carbon’s four bonds all go to Cl.', structure: skeleton([['C', 0, 1], ['Cl', 1, 1], ['Cl', 1, 1], ['Cl', 1, 1], ['Cl', 1, 1]]) },
  { name: 'Carbon tetrafluoride', group: 'Halogen compounds', task: 'Make CF₄: carbon bonded to four fluorines.', hint: 'Same as CCl₄ but with fluorine.', structure: skeleton([['C', 0, 1], ['F', 1, 1], ['F', 1, 1], ['F', 1, 1], ['F', 1, 1]]) },
  { name: 'Chloroethane', group: 'Halogen compounds', task: 'Make C₂H₅Cl: an ethane with one chlorine.', hint: 'Bond C–C, attach Cl to one carbon, then Fill H.', structure: skeleton([['C', 0, 1], ['C', 1, 1], ['Cl', 2, 1]]) },
  // Alcohols and ethers
  { name: 'Methanol', group: 'Alcohols and ethers', task: 'Make CH₃OH: carbon bonded to one oxygen, which carries a hydrogen.', hint: 'Bond C–O, then Fill H.', structure: skeleton([['C', 0, 1], ['O', 1, 1]]) },
  { name: 'Dimethyl ether', group: 'Alcohols and ethers', task: 'Make CH₃OCH₃: an oxygen bridging two carbons.', hint: 'Bond C–O–C, then Fill H. Oxygen keeps no hydrogen.', structure: skeleton(chain('C', 'O', 'C')) },
  { name: 'Diethyl ether', group: 'Alcohols and ethers', task: 'Make C₂H₅OC₂H₅: an oxygen bridging two C–C groups.', hint: 'Build C–C–O–C–C, then Fill H.', structure: skeleton(chain('C', 'C', 'O', 'C', 'C')) },
  { name: 'Propan-1-ol', group: 'Alcohols and ethers', task: 'Make C₃H₇OH with the OH on the end carbon.', hint: 'Build C–C–C–O, then Fill H.', structure: skeleton(chain('C', 'C', 'C', 'O')) },
  { name: 'Propan-2-ol', group: 'Alcohols and ethers', task: 'Make C₃H₇OH with the OH on the middle carbon.', hint: 'Attach O to the middle carbon of a C–C–C chain.', structure: skeleton([['C', 0, 1], ['C', 1, 1], ['C', 2, 1], ['O', 2, 1]]) },
  { name: 'Ethylene glycol', group: 'Alcohols and ethers', task: 'Make HOCH₂CH₂OH: two carbons, each carrying an OH.', hint: 'Build O–C–C–O, then Fill H.', structure: skeleton(chain('O', 'C', 'C', 'O')) },
  { name: 'Glycerol', group: 'Alcohols and ethers', task: 'Make C₃H₈O₃: a three-carbon chain with an OH on every carbon.', hint: 'Attach one O to each of the three carbons, then Fill H.', structure: skeleton([['C', 0, 1], ['C', 1, 1], ['C', 2, 1], ['O', 1, 1], ['O', 2, 1], ['O', 3, 1]]) },
  // Carbonyls and acids
  { name: 'Formaldehyde', group: 'Carbonyls and acids', task: 'Make CH₂O: carbon double-bonded to oxygen, plus two hydrogens.', hint: 'Use a Double bond for C=O, then Fill H.', structure: skeleton([['C', 0, 1], ['O', 1, 2]]) },
  { name: 'Acetaldehyde', group: 'Carbonyls and acids', task: 'Make CH₃CHO: a C–C chain where the end carbon has a C=O.', hint: 'Bond C–C, attach O to the second carbon with a double bond.', structure: skeleton([['C', 0, 1], ['C', 1, 1], ['O', 2, 2]]) },
  { name: 'Acetone', group: 'Carbonyls and acids', task: 'Make (CH₃)₂CO: a middle carbon with a C=O and a carbon on each side.', hint: 'Attach O (double) and two carbons to the same central carbon.', structure: skeleton([['C', 0, 1], ['O', 1, 2], ['C', 1, 1], ['C', 1, 1]]) },
  { name: 'Formic acid', group: 'Carbonyls and acids', task: 'Make HCOOH: carbon with a C=O and an OH, plus one hydrogen.', hint: 'Attach O (double) and O (single) to carbon, then Fill H.', structure: skeleton([['C', 0, 1], ['O', 1, 2], ['O', 1, 1]]) },
  { name: 'Acetic acid', group: 'Carbonyls and acids', task: 'Make CH₃COOH: a methyl group joined to a carboxyl group (C=O and OH).', hint: 'Bond C–C, then give the second carbon a double O and a single O.', structure: skeleton([['C', 0, 1], ['C', 1, 1], ['O', 2, 2], ['O', 2, 1]]) },
  { name: 'Carbonic acid', group: 'Carbonyls and acids', task: 'Make H₂CO₃: one carbon with a C=O and two OH groups.', hint: 'Attach one double-bonded O and two single-bonded O to carbon.', structure: skeleton([['C', 0, 1], ['O', 1, 2], ['O', 1, 1], ['O', 1, 1]]) },
  // Nitrogen
  { name: 'Methylamine', group: 'Nitrogen compounds', task: 'Make CH₃NH₂: carbon bonded to an NH₂ group.', hint: 'Bond C–N, then Fill H.', structure: skeleton([['C', 0, 1], ['N', 1, 1]]) },
  { name: 'Ethylamine', group: 'Nitrogen compounds', task: 'Make C₂H₅NH₂: a C–C chain ending in an NH₂ group.', hint: 'Build C–C–N, then Fill H.', structure: skeleton(chain('C', 'C', 'N')) },
  { name: 'Hydrogen cyanide', group: 'Nitrogen compounds', task: 'Make HCN: carbon triple-bonded to nitrogen, with one hydrogen on carbon.', hint: 'Use a Triple bond between C and N, then Fill H.', structure: skeleton([['C', 0, 1], ['N', 1, 3]]) },
  { name: 'Acetonitrile', group: 'Nitrogen compounds', task: 'Make CH₃CN: a methyl group joined to a C≡N group.', hint: 'Bond C–C, then attach N to the second carbon with a triple bond.', structure: skeleton([['C', 0, 1], ['C', 1, 1], ['N', 2, 3]]) },
  { name: 'Urea', group: 'Nitrogen compounds', task: 'Make CO(NH₂)₂: a C=O with an NH₂ group on each side.', hint: 'Attach O (double) and two N to one carbon, then Fill H.', structure: skeleton([['C', 0, 1], ['O', 1, 2], ['N', 1, 1], ['N', 1, 1]]) },
  { name: 'Acetamide', group: 'Nitrogen compounds', task: 'Make CH₃CONH₂: a methyl group joined to a C=O that also carries NH₂.', hint: 'Bond C–C, then give the second carbon a double O and an N.', structure: skeleton([['C', 0, 1], ['C', 1, 1], ['O', 2, 2], ['N', 2, 1]]) },
  { name: 'Hydrazine', group: 'Nitrogen compounds', task: 'Make N₂H₄: two nitrogens bonded together, each with two hydrogens.', hint: 'Bond N–N, then Fill H.', structure: skeleton(chain('N', 'N')) },
  { name: 'Hydroxylamine', group: 'Nitrogen compounds', task: 'Make NH₂OH: nitrogen bonded to an OH group.', hint: 'Bond N–O, then Fill H.', structure: skeleton(chain('N', 'O')) },
  // Sulfur, phosphorus and acids that use bigger valences
  { name: 'Methanethiol', group: 'Sulfur and phosphorus', task: 'Make CH₃SH: carbon bonded to an SH group.', hint: 'Sulfur takes the place of oxygen in methanol.', structure: skeleton([['C', 0, 1], ['S', 1, 1]]) },
  { name: 'Sulfur dioxide', group: 'Sulfur and phosphorus', task: 'Make SO₂: sulfur double-bonded to two oxygens.', hint: 'Sulfur can form 4 bonds, so two double bonds are fine.', structure: skeleton([['S', 0, 1], ['O', 1, 2], ['O', 1, 2]]) },
  { name: 'Sulfur trioxide', group: 'Sulfur and phosphorus', task: 'Make SO₃: sulfur double-bonded to three oxygens.', hint: 'Sulfur can form up to 6 bonds.', structure: skeleton([['S', 0, 1], ['O', 1, 2], ['O', 1, 2], ['O', 1, 2]]) },
  { name: 'Sulfuric acid', group: 'Sulfur and phosphorus', task: 'Make H₂SO₄: sulfur with two S=O bonds and two OH groups.', hint: 'Attach two double O and two single O, then Fill H.', structure: skeleton([['S', 0, 1], ['O', 1, 2], ['O', 1, 2], ['O', 1, 1], ['O', 1, 1]]) },
  { name: 'Phosphoric acid', group: 'Sulfur and phosphorus', task: 'Make H₃PO₄: phosphorus with one P=O bond and three OH groups.', hint: 'Phosphorus can form 5 bonds: one double and three single.', structure: skeleton([['P', 0, 1], ['O', 1, 2], ['O', 1, 1], ['O', 1, 1], ['O', 1, 1]]) },
];
extras.forEach((e) => { if (!knownMolecules.some((m) => m.key === e.name)) knownMolecules.push({ key: e.name, name: e.name, structure: e.structure, group: e.group }); });

// ---- Everyday molecules: library only (not challenges), found by the Library search ----
// Structures are the textbook connectivity (Kekulé form for rings). The kit shows which atoms are
// bonded; it does not show handedness (stereochemistry), so mirror-image forms look the same.
const everyday: { name: string; fact: string; structure: Structure }[] = [
  { name: 'Caffeine', fact: 'The stimulant in coffee, tea and cola. It blocks adenosine, a brain signal that builds up and makes you feel tired.',
    structure: skeleton([['N', 0, 1], ['C', 1, 1], ['N', 2, 1], ['C', 3, 1], ['C', 4, 2], ['C', 5, 1], ['N', 5, 1], ['C', 7, 1], ['N', 8, 2], ['O', 2, 2], ['O', 6, 2], ['C', 1, 1], ['C', 3, 1], ['C', 7, 1]], [[6, 1, 1], [9, 4, 1]]) },
  { name: 'Aspirin', fact: 'Acetylsalicylic acid, a pain and fever reliever. It is made by adding an acetyl group to salicylic acid, a relative of a compound found in willow bark.',
    structure: relax(ring(6, true, [['O', 1, 1], ['C', 7, 1], ['O', 8, 2], ['C', 8, 1], ['C', 2, 1], ['O', 11, 2], ['O', 11, 1]])) },
  { name: 'Paracetamol', fact: 'Also called acetaminophen: a common pain and fever reliever. Its OH and NH groups sit on opposite (para) corners of the ring.',
    structure: relax(ring(6, true, [['O', 1, 1], ['N', 4, 1], ['C', 8, 1], ['O', 9, 2], ['C', 9, 1]])) },
  { name: 'Ibuprofen', fact: 'An anti-inflammatory pain reliever. Tablets contain a 50:50 mix of its two mirror-image forms, which this model does not tell apart.',
    structure: relax(ring(6, true, [['C', 1, 1], ['C', 7, 1], ['C', 8, 1], ['C', 8, 1], ['C', 4, 1], ['C', 11, 1], ['C', 11, 1], ['O', 13, 2], ['O', 13, 1]])) },
  { name: 'Nicotine', fact: 'An alkaloid made by the tobacco plant. It joins a pyridine ring to a five-membered ring that contains nitrogen.',
    structure: skeleton([['N', 0, 1], ['C', 1, 2], ['C', 2, 1], ['C', 3, 2], ['C', 4, 1], ['C', 5, 2], ['C', 3, 1], ['C', 7, 1], ['C', 8, 1], ['C', 9, 1], ['N', 10, 1], ['C', 11, 1]], [[6, 1, 1], [11, 7, 1]]) },
  { name: 'Vitamin C', fact: 'Ascorbic acid. Humans cannot make it, so it must come from food; a long shortage causes scurvy.',
    structure: skeleton([['C', 0, 1], ['C', 1, 1], ['C', 2, 2], ['C', 3, 1], ['O', 4, 1], ['O', 1, 2], ['O', 2, 1], ['O', 3, 1], ['C', 4, 1], ['O', 9, 1], ['C', 9, 1], ['O', 11, 1]], [[5, 1, 1]]) },
  { name: 'Glucose (open chain)', fact: 'The main sugar in blood. In water almost all glucose curls into a ring; this is the open-chain form, with a C=O at one end.',
    structure: relax(skeleton([['C', 0, 1], ['C', 1, 1], ['C', 2, 1], ['C', 3, 1], ['C', 4, 1], ['C', 5, 1], ['O', 1, 2], ['O', 2, 1], ['O', 3, 1], ['O', 4, 1], ['O', 5, 1], ['O', 6, 1]])) },
  { name: 'Citric acid', fact: 'The sour taste of lemons and limes. It also gives its name to the citric acid cycle, which cells use to release energy.',
    structure: relax(skeleton([['C', 0, 1], ['O', 1, 1], ['C', 1, 1], ['O', 3, 2], ['O', 3, 1], ['C', 1, 1], ['C', 6, 1], ['O', 7, 2], ['O', 7, 1], ['C', 1, 1], ['C', 10, 1], ['O', 11, 2], ['O', 11, 1]])) },
  { name: 'Lactic acid', fact: 'Found in yogurt and sour milk, where bacteria make it from milk sugar. Muscles also make lactate during hard exercise.',
    structure: relax(skeleton([['C', 0, 1], ['C', 1, 1], ['O', 2, 1], ['C', 2, 1], ['O', 4, 2], ['O', 4, 1]])) },
  { name: 'Adrenaline', fact: 'Also called epinephrine: the fight-or-flight hormone. It raises heart rate and is used in emergency injections for severe allergies.',
    structure: relax(ring(6, true, [['C', 1, 1], ['O', 7, 1], ['C', 7, 1], ['N', 9, 1], ['C', 10, 1], ['O', 3, 1], ['O', 4, 1]])) },
];
everyday.forEach((e) => knownMolecules.push({ key: e.name, name: e.name, structure: e.structure, group: 'Everyday molecules', fact: e.fact }));

// ---- The 200+ molecule library (library.ts): written as SMILES-style strings, built once at load ----
for (const e of libraryEntries) {
  if (knownMolecules.some((m) => m.key === e.name)) continue;
  // Built on first use and then kept, so opening the app does not lay out hundreds of molecules.
  let cached: Structure | null = null;
  knownMolecules.push({
    key: e.name, name: e.name, group: e.group, family: e.family, fact: moleculeFacts[e.name], tip: e.tip,
    get structure() {
      if (!cached) {
        const built = fromSmiles(e.smiles);
        // Rings and fused rings need a tidy-up so the picture is not a tangle; chains already lay out well.
        cached = built.bonds.length >= built.atoms.length ? relax(built, 200) : built;
      }
      return cached;
    },
  });
}

// Starters and extras were added before the library; give them their written fact too.
for (const m of knownMolecules) if (!m.fact && moleculeFacts[m.name]) m.fact = moleculeFacts[m.name];

/** The Library's sections, in order, each with its molecules. */
export const libraryGroups = (() => {
  const order: string[] = [];
  const map = new Map<string, KnownMolecule[]>();
  for (const m of knownMolecules) {
    const g = m.group ?? 'Small molecules';
    if (!map.has(g)) { map.set(g, []); order.push(g); }
    map.get(g)!.push(m);
  }
  const first = ['Starters', 'Everyday molecules', 'Small molecules'];
  return [...first.filter((g) => map.has(g)), ...order.filter((g) => !first.includes(g))].map((group) => ({ group, molecules: map.get(group)! }));
})();
// These stay in the library (reactions use them) but are not challenges, which keeps the list at exactly 60.
const notChallenges = new Set(['Bromomethane', 'Diethyl ether']);

/** The kit's name for a built molecule, or null if it is not one it knows. */
export function identify(s: Structure): string | null {
  return identifyMolecule(s)?.name ?? null;
}
export function identifyMolecule(s: Structure): KnownMolecule | null {
  if (!s.atoms.length) return null;
  return knownMolecules.find((m) => sameMolecule(s, m.structure)) ?? null;
}

// ---- Check my molecule ----

export type CheckResult = { ok: boolean; items: { kind: 'good' | 'fix'; text: string }[] };
export function checkStructure(s: Structure): CheckResult {
  if (!s.atoms.length) return { ok: false, items: [{ kind: 'fix', text: 'Add at least one atom to check.' }] };
  const items: CheckResult['items'] = [];
  let needs = 0, over = 0, unchecked = 0;
  for (const a of s.atoms) {
    const g = atomGuide(s, a.id)!;
    const label = `${a.element} (atom ${a.id})`;
    if (g.state === 'needs') { needs++; items.push({ kind: 'fix', text: `${label} needs ${g.missing} more ${g.missing === 1 ? 'bond' : 'bonds'}.` }); }
    else if (g.state === 'over') { over++; items.push({ kind: 'fix', text: `${label} has too many bonds (${g.sum}).` }); }
    else if (g.state === 'unchecked') unchecked++;
  }
  const pieces = fragments(s);
  if (pieces > 1) items.push({ kind: 'fix', text: `The atoms form ${pieces} separate pieces. Bond them together, or keep them apart on purpose.` });
  if (!needs && !over) items.push({ kind: 'good', text: 'Every checked atom has its usual number of bonds.' });
  if (pieces === 1) items.push({ kind: 'good', text: 'All atoms are connected in one molecule.' });
  if (unchecked) items.push({ kind: 'good', text: `${unchecked} ${unchecked === 1 ? 'atom has' : 'atoms have'} no simple bond rule, so ${unchecked === 1 ? 'it was' : 'they were'} not checked.` });
  const charge = s.atoms.reduce((n, a) => n + a.charge, 0);
  if (charge) items.push({ kind: 'good', text: `Net charge ${charge > 0 ? '+' : ''}${charge}.` });
  return { ok: !needs && !over && pieces === 1, items };
}

// ---- Challenges ----

export type Challenge = { id: string; title: string; group: string; task: string; hint: string; target: string };
export const challenges: Challenge[] = [
  { id: 'hydrogen', title: 'Build hydrogen', group: 'Starter molecules', task: 'Make H₂: two hydrogen atoms sharing one bond.', hint: 'Add an H, attach a second H to it.', target: 'Hydrogen' },
  { id: 'water', title: 'Build water', group: 'Starter molecules', task: 'Make H₂O: one oxygen with two hydrogens.', hint: 'Add O, then use “Add 2 H to O” in the guide.', target: 'Water' },
  { id: 'hcl', title: 'Build hydrogen chloride', group: 'Starter molecules', task: 'Make HCl: one hydrogen bonded to one chlorine.', hint: 'Chlorine forms 1 bond, and so does hydrogen.', target: 'Hydrogen chloride' },
  { id: 'ammonia', title: 'Build ammonia', group: 'Starter molecules', task: 'Make NH₃: nitrogen with three hydrogens.', hint: 'Nitrogen forms 3 bonds.', target: 'Ammonia' },
  { id: 'methane', title: 'Build methane', group: 'Starter molecules', task: 'Make CH₄: carbon with four hydrogens.', hint: 'Carbon forms 4 bonds.', target: 'Methane' },
  { id: 'co2', title: 'Build carbon dioxide', group: 'Starter molecules', task: 'Make CO₂: carbon double-bonded to two oxygens.', hint: 'Set the bond order to Double before attaching O.', target: 'Carbon dioxide' },
  { id: 'n2', title: 'Build nitrogen gas', group: 'Starter molecules', task: 'Make N₂: two nitrogens joined by a triple bond.', hint: 'Each N needs 3 bonds, so use a Triple bond.', target: 'Nitrogen' },
  { id: 'ethene', title: 'Build ethene', group: 'Starter molecules', task: 'Make C₂H₄: two carbons with a double bond, each with two hydrogens.', hint: 'Bond C=C first, then fill the hydrogens.', target: 'Ethene' },
  { id: 'ethanol', title: 'Build ethanol', group: 'Starter molecules', task: 'Make C₂H₅OH: a C–C–O chain with all hydrogens filled in.', hint: 'Build C–C–O, then use Fill H.', target: 'Ethanol' },
  { id: 'peroxide', title: 'Build hydrogen peroxide', group: 'Starter molecules', task: 'Make H₂O₂: two oxygens bonded together, each with one hydrogen.', hint: 'Unlike water, the two oxygens are bonded to each other.', target: 'Hydrogen peroxide' },
];
challenges.push(...extras.filter((e) => !notChallenges.has(e.name)).map((e): Challenge => ({
  id: e.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), title: `Build ${e.name.charAt(0).toLowerCase()}${e.name.slice(1)}`.replace(/^Build (\w)/, (_, c) => `Build ${c}`),
  group: e.group, task: e.task, hint: e.hint, target: e.name,
})));

const subscripted = (f: string) => f.replace(/\d+/g, (d) => [...d].map((c) => '₀₁₂₃₄₅₆₇₈₉'[+c]).join(''));
const familyHint: Record<string, string> = {
  Alkane: 'Bond the carbons in a chain (or branch), then use Fill H.',
  Alkene: 'Set the bond order to Double for the C=C, then Fill H.',
  Alkyne: 'Set the bond order to Triple for the C≡C, then Fill H.',
  Cycloalkane: 'Join the carbons into a closed ring, then Fill H.',
  Cycloalkene: 'Join the carbons into a ring, make one bond Double, then Fill H.',
  Halogenoalkane: 'Build the carbon skeleton, attach the halogen atoms, then Fill H.',
  Alcohol: 'Build the carbon skeleton, attach O to the right carbon, then Fill H.',
  Ether: 'Put one O between two carbon groups, then Fill H.',
  Aldehyde: 'The C=O sits on an end carbon; attach O with a Double bond, then Fill H.',
  Ketone: 'The C=O sits on a middle carbon; attach O with a Double bond, then Fill H.',
  'Carboxylic acid': 'Give one carbon a double O and a single O (the OH), then Fill H.',
  Ester: 'Join a C=O carbon to an O that bonds to a second carbon group, then Fill H.',
  Amine: 'Attach N to a carbon group, then Fill H.',
  Amide: 'Give the carbon a double O and an N, then Fill H.',
  Nitrile: 'Attach N to carbon with a Triple bond, then Fill H.',
  Thiol: 'Sulfur takes the place of oxygen in an alcohol; attach S, then Fill H.',
  'Aromatic hydrocarbon': 'Build the six-carbon ring with alternating double bonds, add any side groups, then Fill H.',
};
challenges.push(...libraryEntries.filter((e) => !challenges.some((c) => c.target === e.name)).map((e): Challenge => ({
  id: e.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
  title: `Build ${e.name.charAt(0).toLowerCase()}${e.name.slice(1)}`.replace(/^Build (\w)/, (_, c) => `Build ${c}`),
  group: e.group,
  task: `Make ${subscripted(e.formula)}: ${e.tip ?? `${e.name}, family: ${e.family.toLowerCase()}.`}`,
  hint: familyHint[e.family] ?? 'Build the skeleton first, then use Fill H.',
  target: e.name,
})));
export const challengeGroups = [...new Set(challenges.map((c) => c.group))];
export const challengeTarget = (c: Challenge) => knownMolecules.find((m) => m.key === c.target)!.structure;
/** A challenge is solved when the build matches the target exactly and every atom has its usual bonds. */
export const solves = (c: Challenge, s: Structure) => sameMolecule(s, challengeTarget(c)) && checkStructure(s).ok;

/** Ordered challenges: each mission unlocks when every one before it is solved. */
export const nextMission = (solved: readonly string[]) => challenges.find((c) => !solved.includes(c.id)) ?? null;

export type MissionItem = { text: string; have: number; need: number; done: boolean; count: boolean };
/**
 * A live checklist for building `target`: atoms of each element, bonds of each order, then
 * "every atom has its usual bonds" and "one connected piece". It never reveals where atoms go.
 */
export function missionChecklist(target: Structure, s: Structure): MissionItem[] {
  const want = atomCounts(target), have = atomCounts(s);
  const elements = Object.keys(want).sort((a, b) => (a === 'C' ? -1 : b === 'C' ? 1 : a === 'H' ? 1 : b === 'H' ? -1 : a.localeCompare(b)));
  const items: MissionItem[] = elements.map((el) => ({ text: `${el} atoms`, have: have[el] ?? 0, need: want[el], done: (have[el] ?? 0) === want[el], count: true }));
  const extra = Object.keys(have).filter((el) => !want[el]);
  if (extra.length) items.push({ text: `Remove ${extra.join(', ')} (not in this molecule)`, have: extra.reduce((n, el) => n + have[el], 0), need: 0, done: false, count: false });
  const pt = properties(target), ps = properties(s);
  for (const [key, label] of [['double', 'Double bonds'], ['triple', 'Triple bonds']] as const) {
    if (pt[key] || ps[key]) items.push({ text: label, have: ps[key], need: pt[key], done: ps[key] === pt[key], count: true });
  }
  const check = checkStructure(s);
  const complete = s.atoms.length > 0 && !check.items.some((i) => i.kind === 'fix' && !/separate pieces/.test(i.text));
  items.push({ text: 'Every atom has its usual number of bonds', have: complete ? 1 : 0, need: 1, done: complete, count: false });
  items.push({ text: 'All atoms joined in one molecule', have: s.atoms.length && fragments(s) === 1 ? 1 : 0, need: 1, done: s.atoms.length > 0 && fragments(s) === 1, count: false });
  return items;
}

// ---- Reactions (every equation is verified balanced by the tests) ----

export type Reaction = { id: string; name: string; group: string; note: string; reactants: [number, string][]; products: [number, string][] };
export const reactions: Reaction[] = [
  { id: 'water', name: 'Making water', group: 'Making compounds from elements', note: 'Hydrogen burns in oxygen. Each O₂ splits and joins two H₂.', reactants: [[2, 'Hydrogen'], [1, 'Oxygen']], products: [[2, 'Water']] },
  { id: 'ammonia', name: 'Making ammonia', group: 'Making compounds from elements', note: 'The Haber process joins nitrogen and hydrogen, breaking the strong N≡N bond.', reactants: [[1, 'Nitrogen'], [3, 'Hydrogen']], products: [[2, 'Ammonia']] },
  { id: 'hcl', name: 'Making hydrogen chloride', group: 'Making compounds from elements', note: 'One H–H bond and one Cl–Cl bond break; two H–Cl bonds form.', reactants: [[1, 'Hydrogen'], [1, 'Chlorine']], products: [[2, 'Hydrogen chloride']] },
  { id: 'hf', name: 'Making hydrogen fluoride', group: 'Making compounds from elements', note: 'Hydrogen and fluorine react violently, even in the cold and dark.', reactants: [[1, 'Hydrogen'], [1, 'Fluorine']], products: [[2, 'Hydrogen fluoride']] },
  { id: 'hbr', name: 'Making hydrogen bromide', group: 'Making compounds from elements', note: 'Bromine vapour and hydrogen combine more gently than chlorine does.', reactants: [[1, 'Hydrogen'], [1, 'Bromine']], products: [[2, 'Hydrogen bromide']] },
  { id: 'hi', name: 'Making hydrogen iodide', group: 'Making compounds from elements', note: 'Iodine reacts with hydrogen slowly and the reaction can run backwards too.', reactants: [[1, 'Hydrogen'], [1, 'Iodine']], products: [[2, 'Hydrogen iodide']] },
  { id: 'methane', name: 'Burning methane', group: 'Burning (combustion)', note: 'Natural gas burning: methane and oxygen become carbon dioxide and water.', reactants: [[1, 'Methane'], [2, 'Oxygen']], products: [[1, 'Carbon dioxide'], [2, 'Water']] },
  { id: 'ethane', name: 'Burning ethane', group: 'Burning (combustion)', note: 'Ethane burns completely when there is plenty of oxygen.', reactants: [[2, 'Ethane'], [7, 'Oxygen']], products: [[4, 'Carbon dioxide'], [6, 'Water']] },
  { id: 'ethene', name: 'Burning ethene', group: 'Burning (combustion)', note: 'Ethene burns completely to carbon dioxide and water.', reactants: [[1, 'Ethene'], [3, 'Oxygen']], products: [[2, 'Carbon dioxide'], [2, 'Water']] },
  { id: 'acetylene', name: 'Burning acetylene', group: 'Burning (combustion)', note: 'Acetylene burns very hot, which is why it is used in welding torches.', reactants: [[2, 'Acetylene'], [5, 'Oxygen']], products: [[4, 'Carbon dioxide'], [2, 'Water']] },
  { id: 'propane', name: 'Burning propane', group: 'Burning (combustion)', note: 'Propane is the gas in camping stoves and barbecue cylinders.', reactants: [[1, 'Propane'], [5, 'Oxygen']], products: [[3, 'Carbon dioxide'], [4, 'Water']] },
  { id: 'butane', name: 'Burning butane', group: 'Burning (combustion)', note: 'Butane is the fuel in lighters and portable stoves.', reactants: [[2, 'Butane'], [13, 'Oxygen']], products: [[8, 'Carbon dioxide'], [10, 'Water']] },
  { id: 'propene', name: 'Burning propene', group: 'Burning (combustion)', note: 'Propene burns to carbon dioxide and water like other hydrocarbons.', reactants: [[2, 'Propene'], [9, 'Oxygen']], products: [[6, 'Carbon dioxide'], [6, 'Water']] },
  { id: 'propyne', name: 'Burning propyne', group: 'Burning (combustion)', note: 'Propyne has a triple bond, so it needs fewer oxygen molecules per carbon.', reactants: [[1, 'Propyne'], [4, 'Oxygen']], products: [[3, 'Carbon dioxide'], [2, 'Water']] },
  { id: 'cyclohexane', name: 'Burning cyclohexane', group: 'Burning (combustion)', note: 'A ring of six carbons burns to six carbon dioxide molecules.', reactants: [[1, 'Cyclohexane'], [9, 'Oxygen']], products: [[6, 'Carbon dioxide'], [6, 'Water']] },
  { id: 'benzene', name: 'Burning benzene', group: 'Burning (combustion)', note: 'Benzene burns with a smoky flame in air, but completely given enough oxygen.', reactants: [[2, 'Benzene'], [15, 'Oxygen']], products: [[12, 'Carbon dioxide'], [6, 'Water']] },
  { id: 'toluene', name: 'Burning toluene', group: 'Burning (combustion)', note: 'Toluene is benzene with a methyl group, and burns the same way.', reactants: [[1, 'Toluene'], [9, 'Oxygen']], products: [[7, 'Carbon dioxide'], [4, 'Water']] },
  { id: 'methanol', name: 'Burning methanol', group: 'Burning (combustion)', note: 'Methanol burns with a nearly invisible flame.', reactants: [[2, 'Methanol'], [3, 'Oxygen']], products: [[2, 'Carbon dioxide'], [4, 'Water']] },
  { id: 'ethanol', name: 'Burning ethanol', group: 'Burning (combustion)', note: 'The alcohol in spirit burners and some fuels.', reactants: [[1, 'Ethanol'], [3, 'Oxygen']], products: [[2, 'Carbon dioxide'], [3, 'Water']] },
  { id: 'propanol', name: 'Burning propan-1-ol', group: 'Burning (combustion)', note: 'Each propanol molecule makes three carbon dioxide molecules.', reactants: [[2, 'Propan-1-ol'], [9, 'Oxygen']], products: [[6, 'Carbon dioxide'], [8, 'Water']] },
  { id: 'dimethylether', name: 'Burning dimethyl ether', group: 'Burning (combustion)', note: 'Dimethyl ether has the same formula as ethanol and burns the same way.', reactants: [[1, 'Dimethyl ether'], [3, 'Oxygen']], products: [[2, 'Carbon dioxide'], [3, 'Water']] },
  { id: 'glycol', name: 'Burning ethylene glycol', group: 'Burning (combustion)', note: 'Antifreeze burns to carbon dioxide and water.', reactants: [[2, 'Ethylene glycol'], [5, 'Oxygen']], products: [[4, 'Carbon dioxide'], [6, 'Water']] },
  { id: 'glycerol', name: 'Burning glycerol', group: 'Burning (combustion)', note: 'Glycerol already contains oxygen, so it needs less from the air.', reactants: [[2, 'Glycerol'], [7, 'Oxygen']], products: [[6, 'Carbon dioxide'], [8, 'Water']] },
  { id: 'formaldehyde', name: 'Burning formaldehyde', group: 'Burning (combustion)', note: 'The smallest aldehyde burns to carbon dioxide and water.', reactants: [[1, 'Formaldehyde'], [1, 'Oxygen']], products: [[1, 'Carbon dioxide'], [1, 'Water']] },
  { id: 'acetaldehyde', name: 'Burning acetaldehyde', group: 'Burning (combustion)', note: 'Acetaldehyde burns completely given enough oxygen.', reactants: [[2, 'Acetaldehyde'], [5, 'Oxygen']], products: [[4, 'Carbon dioxide'], [4, 'Water']] },
  { id: 'acetone', name: 'Burning acetone', group: 'Burning (combustion)', note: 'Acetone is the solvent in nail-polish remover, and it is flammable.', reactants: [[1, 'Acetone'], [4, 'Oxygen']], products: [[3, 'Carbon dioxide'], [3, 'Water']] },
  { id: 'methylamine', name: 'Burning methylamine', group: 'Burning (combustion)', note: 'Burning an amine releases nitrogen gas as well as carbon dioxide and water.', reactants: [[4, 'Methylamine'], [9, 'Oxygen']], products: [[4, 'Carbon dioxide'], [10, 'Water'], [2, 'Nitrogen']] },
  { id: 'ammonia-burn', name: 'Burning ammonia', group: 'Burning (combustion)', note: 'Ammonia burns to nitrogen and water, a fuel with no carbon.', reactants: [[4, 'Ammonia'], [3, 'Oxygen']], products: [[2, 'Nitrogen'], [6, 'Water']] },
  { id: 'hydrazine-burn', name: 'Burning hydrazine', group: 'Burning (combustion)', note: 'Hydrazine has been used as rocket fuel: it burns to nitrogen and water.', reactants: [[1, 'Hydrazine'], [1, 'Oxygen']], products: [[1, 'Nitrogen'], [2, 'Water']] },
  { id: 'h2s', name: 'Burning hydrogen sulfide', group: 'Burning (combustion)', note: 'Hydrogen sulfide (the rotten-egg gas) burns to sulfur dioxide and water.', reactants: [[2, 'Hydrogen sulfide'], [3, 'Oxygen']], products: [[2, 'Sulfur dioxide'], [2, 'Water']] },
  { id: 'methanethiol', name: 'Burning methanethiol', group: 'Burning (combustion)', note: 'Burning a sulfur compound makes sulfur dioxide as well.', reactants: [[1, 'Methanethiol'], [3, 'Oxygen']], products: [[1, 'Carbon dioxide'], [1, 'Sulfur dioxide'], [2, 'Water']] },
  { id: 'chloromethane', name: 'Making chloromethane', group: 'Swapping atoms (substitution)', note: 'In sunlight, chlorine swaps places with one hydrogen of methane.', reactants: [[1, 'Methane'], [1, 'Chlorine']], products: [[1, 'Chloromethane'], [1, 'Hydrogen chloride']] },
  { id: 'dichloromethane', name: 'Making dichloromethane', group: 'Swapping atoms (substitution)', note: 'A second chlorine replaces another hydrogen.', reactants: [[1, 'Chloromethane'], [1, 'Chlorine']], products: [[1, 'Dichloromethane'], [1, 'Hydrogen chloride']] },
  { id: 'chloroform', name: 'Making chloroform', group: 'Swapping atoms (substitution)', note: 'A third chlorine replaces another hydrogen.', reactants: [[1, 'Dichloromethane'], [1, 'Chlorine']], products: [[1, 'Chloroform'], [1, 'Hydrogen chloride']] },
  { id: 'ccl4', name: 'Making carbon tetrachloride', group: 'Swapping atoms (substitution)', note: 'With the last hydrogen replaced, all four bonds on carbon go to chlorine.', reactants: [[1, 'Chloroform'], [1, 'Chlorine']], products: [[1, 'Carbon tetrachloride'], [1, 'Hydrogen chloride']] },
  { id: 'bromomethane', name: 'Making bromomethane', group: 'Swapping atoms (substitution)', note: 'Bromine can also replace a hydrogen of methane, making hydrogen bromide.', reactants: [[1, 'Methane'], [1, 'Bromine']], products: [[1, 'Bromomethane'], [1, 'Hydrogen bromide']] },
  { id: 'chloroethane-sub', name: 'Making chloroethane from ethane', group: 'Swapping atoms (substitution)', note: 'Chlorine replaces one hydrogen on ethane.', reactants: [[1, 'Ethane'], [1, 'Chlorine']], products: [[1, 'Chloroethane'], [1, 'Hydrogen chloride']] },
  { id: 'ethene-h2', name: 'Hydrogenating ethene', group: 'Adding to bonds', note: 'Hydrogen adds across the C=C double bond, which becomes a single bond.', reactants: [[1, 'Ethene'], [1, 'Hydrogen']], products: [[1, 'Ethane']] },
  { id: 'acetylene-h2', name: 'Hydrogenating acetylene (one step)', group: 'Adding to bonds', note: 'One H₂ turns the triple bond into a double bond.', reactants: [[1, 'Acetylene'], [1, 'Hydrogen']], products: [[1, 'Ethene']] },
  { id: 'acetylene-2h2', name: 'Hydrogenating acetylene (fully)', group: 'Adding to bonds', note: 'Two H₂ turn the triple bond all the way into a single bond.', reactants: [[1, 'Acetylene'], [2, 'Hydrogen']], products: [[1, 'Ethane']] },
  { id: 'propene-h2', name: 'Hydrogenating propene', group: 'Adding to bonds', note: 'The double bond takes one H₂ and becomes propane.', reactants: [[1, 'Propene'], [1, 'Hydrogen']], products: [[1, 'Propane']] },
  { id: 'benzene-h2', name: 'Hydrogenating benzene', group: 'Adding to bonds', note: 'Three H₂ add to the ring and make cyclohexane, which needs a catalyst and pressure.', reactants: [[1, 'Benzene'], [3, 'Hydrogen']], products: [[1, 'Cyclohexane']] },
  { id: 'ethene-hcl', name: 'Adding HCl to ethene', group: 'Adding to bonds', note: 'Hydrogen chloride adds across the double bond to make chloroethane.', reactants: [[1, 'Ethene'], [1, 'Hydrogen chloride']], products: [[1, 'Chloroethane']] },
  { id: 'ethene-water', name: 'Hydrating ethene', group: 'Adding to bonds', note: 'Steam adds across the double bond: one way ethanol is made industrially.', reactants: [[1, 'Ethene'], [1, 'Water']], products: [[1, 'Ethanol']] },
  { id: 'formaldehyde-h2', name: 'Reducing formaldehyde', group: 'Adding to bonds', note: 'Hydrogen adds to the C=O bond, giving methanol.', reactants: [[1, 'Formaldehyde'], [1, 'Hydrogen']], products: [[1, 'Methanol']] },
  { id: 'acetaldehyde-h2', name: 'Reducing acetaldehyde', group: 'Adding to bonds', note: 'Hydrogen adds to the C=O bond, giving ethanol.', reactants: [[1, 'Acetaldehyde'], [1, 'Hydrogen']], products: [[1, 'Ethanol']] },
  { id: 'acetone-h2', name: 'Reducing acetone', group: 'Adding to bonds', note: 'Hydrogen adds to the C=O bond, giving propan-2-ol.', reactants: [[1, 'Acetone'], [1, 'Hydrogen']], products: [[1, 'Propan-2-ol']] },
  { id: 'hcn-h2', name: 'Reducing hydrogen cyanide', group: 'Adding to bonds', note: 'Two H₂ break the triple bond C≡N and make methylamine.', reactants: [[1, 'Hydrogen cyanide'], [2, 'Hydrogen']], products: [[1, 'Methylamine']] },
  { id: 'acetonitrile-h2', name: 'Reducing acetonitrile', group: 'Adding to bonds', note: 'Two H₂ turn the nitrile group into an amine, giving ethylamine.', reactants: [[1, 'Acetonitrile'], [2, 'Hydrogen']], products: [[1, 'Ethylamine']] },
  { id: 'peroxide', name: 'Breaking down hydrogen peroxide', group: 'Breaking down and reacting with water', note: 'Hydrogen peroxide splits into water and oxygen, which is why it fizzes on a cut.', reactants: [[2, 'Hydrogen peroxide']], products: [[2, 'Water'], [1, 'Oxygen']] },
  { id: 'carbonic', name: 'Carbonic acid breaking down', group: 'Breaking down and reacting with water', note: 'Carbonic acid is unstable: it falls apart into water and carbon dioxide, so fizzy drinks go flat.', reactants: [[1, 'Carbonic acid']], products: [[1, 'Water'], [1, 'Carbon dioxide']] },
  { id: 'formic', name: 'Formic acid breaking down', group: 'Breaking down and reacting with water', note: 'On a metal catalyst, formic acid releases carbon dioxide and hydrogen gas.', reactants: [[1, 'Formic acid']], products: [[1, 'Carbon dioxide'], [1, 'Hydrogen']] },
  { id: 'ethanol-dehydration', name: 'Dehydrating ethanol', group: 'Breaking down and reacting with water', note: 'Hot acid removes water from ethanol and leaves ethene.', reactants: [[1, 'Ethanol']], products: [[1, 'Ethene'], [1, 'Water']] },
  { id: 'ether-formation', name: 'Making dimethyl ether', group: 'Breaking down and reacting with water', note: 'Two methanol molecules join and lose a water molecule.', reactants: [[2, 'Methanol']], products: [[1, 'Dimethyl ether'], [1, 'Water']] },
  { id: 'urea', name: 'Urea reacting with water', group: 'Breaking down and reacting with water', note: 'Water breaks urea into carbon dioxide and ammonia, as bacteria do in soil.', reactants: [[1, 'Urea'], [1, 'Water']], products: [[1, 'Carbon dioxide'], [2, 'Ammonia']] },
  { id: 'acetamide', name: 'Acetamide reacting with water', group: 'Breaking down and reacting with water', note: 'Water splits the amide into acetic acid and ammonia.', reactants: [[1, 'Acetamide'], [1, 'Water']], products: [[1, 'Acetic acid'], [1, 'Ammonia']] },
  { id: 'hydrazine-split', name: 'Hydrazine breaking down', group: 'Breaking down and reacting with water', note: 'Hydrazine can disproportionate into ammonia and nitrogen gas.', reactants: [[3, 'Hydrazine']], products: [[4, 'Ammonia'], [1, 'Nitrogen']] },
  { id: 'so2-o2', name: 'Making sulfur trioxide', group: 'Breaking down and reacting with water', note: 'Sulfur dioxide takes more oxygen: a step in making sulfuric acid.', reactants: [[2, 'Sulfur dioxide'], [1, 'Oxygen']], products: [[2, 'Sulfur trioxide']] },
  { id: 'so3-water', name: 'Making sulfuric acid', group: 'Breaking down and reacting with water', note: 'Sulfur trioxide reacts with water to form sulfuric acid.', reactants: [[1, 'Sulfur trioxide'], [1, 'Water']], products: [[1, 'Sulfuric acid']] },
  { id: 'so2-peroxide', name: 'Sulfur dioxide and peroxide', group: 'Breaking down and reacting with water', note: 'Hydrogen peroxide oxidises sulfur dioxide straight to sulfuric acid.', reactants: [[1, 'Sulfur dioxide'], [1, 'Hydrogen peroxide']], products: [[1, 'Sulfuric acid']] },
  { id: 'burn-pentane', name: 'Burning pentane', group: 'Burning: longer fuels', note: 'Pentane is a main part of petrol vapour and burns completely in plenty of air.', reactants: [[1, 'Pentane'], [8, 'Oxygen']], products: [[5, 'Carbon dioxide'], [6, 'Water']] },
  { id: 'burn-hexane', name: 'Burning hexane', group: 'Burning: longer fuels', note: 'Hexane is used as a solvent and is one of the liquids in petrol.', reactants: [[2, 'Hexane'], [19, 'Oxygen']], products: [[12, 'Carbon dioxide'], [14, 'Water']] },
  { id: 'burn-heptane', name: 'Burning heptane', group: 'Burning: longer fuels', note: 'Heptane is the zero point of the octane-rating scale for petrol.', reactants: [[1, 'Heptane'], [11, 'Oxygen']], products: [[7, 'Carbon dioxide'], [8, 'Water']] },
  { id: 'burn-octane', name: 'Burning octane', group: 'Burning: longer fuels', note: 'Octane is a major part of petrol; this is its complete burning.', reactants: [[2, 'Octane'], [25, 'Oxygen']], products: [[16, 'Carbon dioxide'], [18, 'Water']] },
  { id: 'burn-decane', name: 'Burning decane', group: 'Burning: longer fuels', note: 'Decane is a liquid alkane found in diesel and kerosene.', reactants: [[2, 'Decane'], [31, 'Oxygen']], products: [[20, 'Carbon dioxide'], [22, 'Water']] },
  { id: 'burn-but-1-ene', name: 'Burning but-1-ene', group: 'Burning: longer fuels', note: 'But-1-ene is a gas made when crude oil is cracked.', reactants: [[1, 'But-1-ene'], [6, 'Oxygen']], products: [[4, 'Carbon dioxide'], [4, 'Water']] },
  { id: 'burn-pent-1-ene', name: 'Burning pent-1-ene', group: 'Burning: longer fuels', note: 'Pent-1-ene burns with a smokier flame than pentane because it has more carbon per hydrogen.', reactants: [[2, 'Pent-1-ene'], [15, 'Oxygen']], products: [[10, 'Carbon dioxide'], [10, 'Water']] },
  { id: 'burn-1-3-butadiene', name: 'Burning 1,3-Butadiene', group: 'Burning: longer fuels', note: '1,3-Butadiene is a gas used to make synthetic rubber, and it burns completely given enough air.', reactants: [[2, '1,3-Butadiene'], [11, 'Oxygen']], products: [[8, 'Carbon dioxide'], [6, 'Water']] },
  { id: 'burn-but-1-yne', name: 'Burning but-1-yne', group: 'Burning: longer fuels', note: 'But-1-yne is an alkyne, so it burns with a very hot, sooty flame.', reactants: [[2, 'But-1-yne'], [11, 'Oxygen']], products: [[8, 'Carbon dioxide'], [6, 'Water']] },
  { id: 'burn-cyclopentane', name: 'Burning cyclopentane', group: 'Burning: longer fuels', note: 'Cyclopentane is a ring-shaped liquid used as a foam-blowing agent.', reactants: [[2, 'Cyclopentane'], [15, 'Oxygen']], products: [[10, 'Carbon dioxide'], [10, 'Water']] },
  { id: 'burn-ethylbenzene', name: 'Burning ethylbenzene', group: 'Burning: longer fuels', note: 'Ethylbenzene is made in large amounts to produce styrene.', reactants: [[2, 'Ethylbenzene'], [21, 'Oxygen']], products: [[16, 'Carbon dioxide'], [10, 'Water']] },
  { id: 'burn-styrene', name: 'Burning styrene', group: 'Burning: longer fuels', note: 'Styrene is the building block of polystyrene.', reactants: [[1, 'Styrene'], [10, 'Oxygen']], products: [[8, 'Carbon dioxide'], [4, 'Water']] },
  { id: 'burn-butan-1-ol', name: 'Burning butan-1-ol', group: 'Burning: longer fuels', note: 'Butan-1-ol can be used as a fuel as well as a solvent.', reactants: [[1, 'Butan-1-ol'], [6, 'Oxygen']], products: [[4, 'Carbon dioxide'], [5, 'Water']] },
  { id: 'burn-propane-1-2-diol', name: 'Burning propane-1,2-diol', group: 'Burning: longer fuels', note: 'Propane-1,2-diol is used in antifreeze, and it burns completely in plenty of oxygen.', reactants: [[1, 'Propane-1,2-diol'], [4, 'Oxygen']], products: [[3, 'Carbon dioxide'], [4, 'Water']] },
  { id: 'burn-butanal', name: 'Burning butanal', group: 'Burning: longer fuels', note: 'Butanal is an aldehyde with a sharp smell.', reactants: [[2, 'Butanal'], [11, 'Oxygen']], products: [[8, 'Carbon dioxide'], [8, 'Water']] },
  { id: 'burn-butanone', name: 'Burning butanone', group: 'Burning: longer fuels', note: 'Butanone is a solvent used in paints and glues.', reactants: [[2, 'Butanone'], [11, 'Oxygen']], products: [[8, 'Carbon dioxide'], [8, 'Water']] },
  { id: 'burn-butanoic-acid', name: 'Burning butanoic acid', group: 'Burning: longer fuels', note: 'Butanoic acid gives rancid butter its smell.', reactants: [[1, 'Butanoic acid'], [5, 'Oxygen']], products: [[4, 'Carbon dioxide'], [4, 'Water']] },
  { id: 'burn-ethyl-acetate', name: 'Burning ethyl acetate', group: 'Burning: longer fuels', note: 'Ethyl acetate is a common solvent in nail-polish remover.', reactants: [[1, 'Ethyl acetate'], [5, 'Oxygen']], products: [[4, 'Carbon dioxide'], [4, 'Water']] },
  { id: 'burn-ethanethiol', name: 'Burning ethanethiol', group: 'Burning: longer fuels', note: 'Ethanethiol is added to gas supplies so that leaks can be smelled; sulfur ends up as SO₂.', reactants: [[2, 'Ethanethiol'], [9, 'Oxygen']], products: [[4, 'Carbon dioxide'], [6, 'Water'], [2, 'Sulfur dioxide']] },
  { id: 'burn-dimethyl-sulfide', name: 'Burning dimethyl sulfide', group: 'Burning: longer fuels', note: 'Dimethyl sulfide is made by ocean algae; burning it gives CO₂, water and SO₂.', reactants: [[2, 'Dimethyl sulfide'], [9, 'Oxygen']], products: [[4, 'Carbon dioxide'], [6, 'Water'], [2, 'Sulfur dioxide']] },
  { id: 'burn-glycine', name: 'Burning glycine', group: 'Burning: longer fuels', note: 'Glycine is the simplest amino acid; its nitrogen leaves as N₂ when it burns.', reactants: [[4, 'Glycine'], [9, 'Oxygen']], products: [[8, 'Carbon dioxide'], [10, 'Water'], [2, 'Nitrogen']] },
  { id: 'burn-benzoic-acid', name: 'Burning benzoic acid', group: 'Burning: longer fuels', note: 'Benzoic acid is used to calibrate calorimeters because it burns so cleanly and reproducibly.', reactants: [[2, 'Benzoic acid'], [15, 'Oxygen']], products: [[14, 'Carbon dioxide'], [6, 'Water']] },
  { id: 'hydro-butadiene', name: 'Hydrogenating 1,3-butadiene', group: 'Adding hydrogen and halogens', note: 'Both C=C bonds take up hydrogen, giving the saturated alkane butane.', reactants: [[1, '1,3-Butadiene'], [2, 'Hydrogen']], products: [[1, 'Butane']] },
  { id: 'hydro-butyne', name: 'Hydrogenating but-1-yne', group: 'Adding hydrogen and halogens', note: 'The C≡C bond takes up two H₂ molecules and becomes a single bond.', reactants: [[1, 'But-1-yne'], [2, 'Hydrogen']], products: [[1, 'Butane']] },
  { id: 'hydro-cyclohexadiene', name: 'Hydrogenating 1,3-cyclohexadiene', group: 'Adding hydrogen and halogens', note: 'Two H₂ molecules saturate both C=C bonds of the ring, giving cyclohexane.', reactants: [[1, '1,3-Cyclohexadiene'], [2, 'Hydrogen']], products: [[1, 'Cyclohexane']] },
  { id: 'hydro-propyne', name: 'Hydrogenating propyne', group: 'Adding hydrogen and halogens', note: 'With a catalyst, propyne adds two H₂ and becomes propane.', reactants: [[1, 'Propyne'], [2, 'Hydrogen']], products: [[1, 'Propane']] },
  { id: 'chlorinate-ch2cl2', name: 'Chlorinating methane twice', group: 'Adding hydrogen and halogens', note: 'In sunlight each Cl₂ swaps one H for one Cl; two swaps give dichloromethane.', reactants: [[1, 'Methane'], [2, 'Chlorine']], products: [[1, 'Dichloromethane'], [2, 'Hydrogen chloride']] },
  { id: 'chlorinate-chcl3', name: 'Chlorinating methane three times', group: 'Adding hydrogen and halogens', note: 'Three H atoms are swapped for Cl, giving chloroform and three HCl.', reactants: [[1, 'Methane'], [3, 'Chlorine']], products: [[1, 'Chloroform'], [3, 'Hydrogen chloride']] },
  { id: 'chlorinate-ccl4', name: 'Chlorinating methane fully', group: 'Adding hydrogen and halogens', note: 'All four H atoms are swapped for Cl, giving carbon tetrachloride and four HCl.', reactants: [[1, 'Methane'], [4, 'Chlorine']], products: [[1, 'Carbon tetrachloride'], [4, 'Hydrogen chloride']] },
  { id: 'oxidise-ethanol', name: 'Oxidising ethanol to acetaldehyde', group: 'Oxidising alcohols', note: 'An alcohol with a CH₂OH end loses two H and becomes an aldehyde; oxygen takes the hydrogen as water.', reactants: [[2, 'Ethanol'], [1, 'Oxygen']], products: [[2, 'Acetaldehyde'], [2, 'Water']] },
  { id: 'oxidise-methanol', name: 'Oxidising methanol to formaldehyde', group: 'Oxidising alcohols', note: 'Methanol loses two H atoms to oxygen, giving formaldehyde and water.', reactants: [[2, 'Methanol'], [1, 'Oxygen']], products: [[2, 'Formaldehyde'], [2, 'Water']] },
  { id: 'oxidise-propan2ol', name: 'Oxidising propan-2-ol to acetone', group: 'Oxidising alcohols', note: 'A secondary alcohol is oxidised to a ketone, here acetone.', reactants: [[2, 'Propan-2-ol'], [1, 'Oxygen']], products: [[2, 'Acetone'], [2, 'Water']] },
  { id: 'oxidise-acetaldehyde', name: 'Oxidising acetaldehyde to acetic acid', group: 'Oxidising alcohols', note: 'An aldehyde picks up one oxygen atom and becomes a carboxylic acid.', reactants: [[2, 'Acetaldehyde'], [1, 'Oxygen']], products: [[2, 'Acetic acid']] },
  { id: 'water-bf3', name: 'Boron trifluoride and water', group: 'Reacting with water', note: 'BF₃ is hydrolysed: each B–F bond is replaced by B–OH, giving boric acid and hydrogen fluoride.', reactants: [[1, 'Boron trifluoride'], [3, 'Water']], products: [[1, 'Boric acid'], [3, 'Hydrogen fluoride']] },
  { id: 'water-sicl4', name: 'Silicon tetrachloride and water', group: 'Reacting with water', note: 'SiCl₄ fumes in damp air because all four Cl atoms are replaced by OH, giving HCl.', reactants: [[1, 'Silicon tetrachloride'], [4, 'Water']], products: [[1, 'Orthosilicic acid'], [4, 'Hydrogen chloride']] },
  { id: 'water-pcl3', name: 'Phosphorus trichloride and water', group: 'Reacting with water', note: 'PCl₃ reacts violently with water, making phosphorous acid and HCl.', reactants: [[1, 'Phosphorus trichloride'], [3, 'Water']], products: [[1, 'Phosphorous acid'], [3, 'Hydrogen chloride']] },
  { id: 'water-pcl5', name: 'Phosphorus pentachloride and water', group: 'Reacting with water', note: 'PCl₅ reacts with enough water to give phosphoric acid and five HCl.', reactants: [[1, 'Phosphorus pentachloride'], [4, 'Water']], products: [[1, 'Phosphoric acid'], [5, 'Hydrogen chloride']] },
  { id: 'water-socl2', name: 'Thionyl chloride and water', group: 'Reacting with water', note: 'Thionyl chloride releases sulfur dioxide and hydrogen chloride on contact with water.', reactants: [[1, 'Thionyl chloride'], [1, 'Water']], products: [[1, 'Sulfur dioxide'], [2, 'Hydrogen chloride']] },
  { id: 'water-cl2o', name: 'Dichlorine monoxide and water', group: 'Reacting with water', note: 'Cl₂O is the anhydride of hypochlorous acid: it adds water and makes two HOCl.', reactants: [[1, 'Dichlorine monoxide'], [1, 'Water']], products: [[2, 'Hypochlorous acid']] },
  { id: 'water-of2', name: 'Oxygen difluoride and water', group: 'Reacting with water', note: 'OF₂ oxidises water, releasing oxygen and hydrogen fluoride.', reactants: [[1, 'Oxygen difluoride'], [1, 'Water']], products: [[1, 'Oxygen'], [2, 'Hydrogen fluoride']] },
  { id: 'water-phosgene', name: 'Phosgene and water', group: 'Reacting with water', note: 'Phosgene breaks down in water to carbon dioxide and hydrogen chloride.', reactants: [[1, 'Phosgene'], [1, 'Water']], products: [[1, 'Carbon dioxide'], [2, 'Hydrogen chloride']] },
  { id: 'water-ncl3', name: 'Nitrogen trichloride and water', group: 'Reacting with water', note: 'NCl₃ is hydrolysed to ammonia and hypochlorous acid.', reactants: [[1, 'Nitrogen trichloride'], [3, 'Water']], products: [[1, 'Ammonia'], [3, 'Hypochlorous acid']] },
  { id: 'water-anhydride', name: 'Acetic anhydride and water', group: 'Reacting with water', note: 'Acetic anhydride adds water and splits into two molecules of acetic acid.', reactants: [[1, 'Acetic anhydride'], [1, 'Water']], products: [[2, 'Acetic acid']] },
  { id: 'water-so2cl2', name: 'Sulfuryl chloride and water', group: 'Reacting with water', note: 'SO₂Cl₂ is hydrolysed to sulfuric acid and hydrogen chloride.', reactants: [[1, 'Sulfuryl chloride'], [2, 'Water']], products: [[1, 'Sulfuric acid'], [2, 'Hydrogen chloride']] },
  { id: 'cs2-burn', name: 'Burning carbon disulfide', group: 'Other reactions', note: 'Carbon disulfide burns with a blue flame, making carbon dioxide and sulfur dioxide.', reactants: [[1, 'Carbon disulfide'], [3, 'Oxygen']], products: [[1, 'Carbon dioxide'], [2, 'Sulfur dioxide']] },
  { id: 'silane-burn', name: 'Burning silane', group: 'Other reactions', note: 'Silane ignites in air, giving silicon dioxide and water.', reactants: [[1, 'Silane'], [2, 'Oxygen']], products: [[1, 'Silicon dioxide'], [2, 'Water']] },
  { id: 'phosphine-burn', name: 'Burning phosphine', group: 'Other reactions', note: 'Phosphine burns in air to make phosphoric acid.', reactants: [[1, 'Phosphine'], [2, 'Oxygen']], products: [[1, 'Phosphoric acid']] },
  { id: 'hydrazine-h2o2', name: 'Hydrazine and hydrogen peroxide', group: 'Other reactions', note: 'This pair was used as a rocket propellant: it releases nitrogen gas and water vapour.', reactants: [[1, 'Hydrazine'], [2, 'Hydrogen peroxide']], products: [[1, 'Nitrogen'], [4, 'Water']] },
  { id: 'borane-water', name: 'Borane and water', group: 'Other reactions', note: 'Borane reacts with water to give boric acid and hydrogen gas.', reactants: [[1, 'Borane'], [3, 'Water']], products: [[1, 'Boric acid'], [3, 'Hydrogen']] },
  { id: 'silane-water', name: 'Silane and water', group: 'Other reactions', note: 'Silane reacts with water, giving orthosilicic acid and hydrogen gas.', reactants: [[1, 'Silane'], [4, 'Water']], products: [[1, 'Orthosilicic acid'], [4, 'Hydrogen']] },
];
export const reactionGroups = [...new Set(reactions.map((r) => r.group))];
export const molecule = (key: string) => knownMolecules.find((m) => m.key === key)!;
export function sideCounts(side: [number, string][]) {
  const total: Record<string, number> = {};
  for (const [n, key] of side) for (const [el, c] of Object.entries(atomCounts(molecule(key).structure))) total[el] = (total[el] ?? 0) + n * c;
  return total;
}
export const isBalanced = (r: Reaction) => JSON.stringify(Object.entries(sideCounts(r.reactants)).sort()) === JSON.stringify(Object.entries(sideCounts(r.products)).sort());

// ---- Reading XYZ and MOL files ----

const covalentRadius: Record<string, number> = { H: .31, B: .84, C: .76, N: .71, O: .66, F: .57, Si: 1.11, P: 1.07, S: 1.05, Cl: 1.02, Br: 1.2, I: 1.39 };
const fromAtoms = (atoms: { element: string; position: Position; charge: number }[], bonds: Structure['bonds']): Structure => {
  if (!atoms.length) throw new Error('No atoms found in the file.');
  if (atoms.length > MAX_ATOMS) throw new Error('Too many atoms (200 is the limit).');
  for (const a of atoms) if (!elementBySymbol[a.element]) throw new Error(`Unknown element “${a.element}”.`);
  return { atoms: atoms.map((a, i) => ({ id: i + 1, ...a })), bonds };
};

export function parseXYZ(text: string): Structure {
  const lines = text.replace(/\r/g, '').split('\n');
  const count = Number.parseInt(lines[0] ?? '', 10);
  if (!Number.isInteger(count) || count < 1) throw new Error('This does not look like an XYZ file.');
  // Checked before any work is done: bond-guessing below compares every pair of atoms.
  if (count > MAX_ATOMS) throw new Error(`Too many atoms (${MAX_ATOMS} is the limit).`);
  const atoms = lines.slice(2, 2 + count).map((line) => {
    const [el, x, y, z] = line.trim().split(/\s+/), p = [x, y, z].map(Number) as Position;
    if (!el || p.some((v) => !Number.isFinite(v) || Math.abs(v) > 1000)) throw new Error('A line in the XYZ file is not valid.');
    return { element: el[0].toUpperCase() + el.slice(1).toLowerCase(), position: p, charge: 0 };
  });
  if (atoms.length !== count) throw new Error('The XYZ file has fewer atoms than it says.');
  // XYZ has no bonds: join atoms that sit closer than their covalent radii allow.
  const bonds: Structure['bonds'] = [];
  atoms.forEach((a, i) => atoms.forEach((b, j) => {
    if (j <= i) return;
    const limit = ((covalentRadius[a.element] ?? 1.3) + (covalentRadius[b.element] ?? 1.3)) * 1.25;
    if (Math.hypot(...a.position.map((v, k) => v - b.position[k])) <= limit) bonds.push({ a: i + 1, b: j + 1, order: 1 });
  }));
  return fromAtoms(atoms, bonds);
}

export function parseMol(text: string): Structure {
  const lines = text.replace(/\r/g, '').split('\n');
  const head = lines[3] ?? '';
  const na = Number.parseInt(head.slice(0, 3), 10), nb = Number.parseInt(head.slice(3, 6), 10);
  if (!Number.isInteger(na) || !Number.isInteger(nb) || na < 1) throw new Error('This does not look like a MOL file.');
  if (na > MAX_ATOMS || nb > 1000) throw new Error(`Too many atoms or bonds (${MAX_ATOMS} atoms and 1000 bonds are the limit).`);
  const atoms = lines.slice(4, 4 + na).map((line) => {
    const p = [line.slice(0, 10), line.slice(10, 20), line.slice(20, 30)].map(Number) as Position, element = line.slice(31, 34).trim();
    if (p.some((v) => !Number.isFinite(v) || Math.abs(v) > 1000)) throw new Error('An atom line in the MOL file is not valid.');
    return { element, position: p, charge: 0 };
  });
  const bonds = lines.slice(4 + na, 4 + na + nb).map((line) => {
    const a = Number.parseInt(line.slice(0, 3), 10), b = Number.parseInt(line.slice(3, 6), 10), order = Number.parseInt(line.slice(6, 9), 10);
    if (!(a >= 1 && a <= na && b >= 1 && b <= na && a !== b && [1, 2, 3].includes(order))) throw new Error('A bond line in the MOL file is not valid.');
    return { a, b, order: order as 1 | 2 | 3 };
  });
  for (const line of lines) if (line.startsWith('M  CHG')) {
    const parts = line.trim().split(/\s+/).slice(3);
    for (let i = 0; i + 1 < parts.length; i += 2) { const atom = atoms[Number(parts[i]) - 1]; if (atom) atom.charge = Number(parts[i + 1]) || 0; }
  }
  const seen = new Set<string>();
  return fromAtoms(atoms, bonds.filter((b) => { const k = [b.a, b.b].sort().join(':'); if (seen.has(k)) return false; seen.add(k); return true; }));
}

/** Opens a .json, .xyz or .mol file's text as a structure. */
export function parseAny(text: string, filename: string, parseJson: (t: string) => Structure): Structure {
  const ext = filename.toLowerCase().split('.').pop();
  if (ext === 'xyz') return parseXYZ(text);
  if (ext === 'mol' || ext === 'sdf') return parseMol(text);
  return parseJson(text);
}

export { bondSum, preset };
