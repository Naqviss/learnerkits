import { formula, fragments, type Structure } from './builder';
import { atomCounts, atomicMass, knownMolecules, molarMass, sameMolecule } from './kit';
import { elementBySymbol } from './elements';

// Facts worked out from a molecule's own bonds: which functional groups it has, how many rings,
// its mass breakdown and which other molecules in the app share its formula. Nothing here is typed in
// per molecule, so it can never disagree with the structure shown.

export type StructureInfo = {
  groups: string[];
  rings: number;
  unsaturation: number | null;
  composition: { symbol: string; name: string; count: number; percent: number }[];
  isomers: string[];
  heavyAtoms: number;
};

function neighbours(s: Structure) {
  const map = new Map<number, { id: number; order: number }[]>();
  for (const a of s.atoms) map.set(a.id, []);
  for (const b of s.bonds) { map.get(b.a)!.push({ id: b.b, order: b.order }); map.get(b.b)!.push({ id: b.a, order: b.order }); }
  return map;
}

/** The functional groups in a structure, recognised from bond patterns. */
export function functionalGroups(s: Structure): string[] {
  const nb = neighbours(s), el = new Map(s.atoms.map((a) => [a.id, a.element]));
  const found = new Map<string, number>();
  const add = (name: string) => found.set(name, (found.get(name) ?? 0) + 1);
  const withEl = (id: number, element: string, order?: number) => nb.get(id)!.filter((n) => el.get(n.id) === element && (order === undefined || n.order === order));
  for (const a of s.atoms) {
    const here = a.element, around = nb.get(a.id)!;
    if (here === 'C') {
      const dO = withEl(a.id, 'O', 2), sO = withEl(a.id, 'O', 1), nN = withEl(a.id, 'N', 1), tN = withEl(a.id, 'N', 3);
      const cLinks = around.filter((n) => el.get(n.id) === 'C').length, hasH = around.some((n) => el.get(n.id) === 'H');
      if (dO.length) {
        const hydroxyl = sO.some((o) => withEl(o.id, 'H').length), ester = sO.some((o) => !withEl(o.id, 'H').length && withEl(o.id, 'C').length > 1);
        if (hydroxyl) add('carboxylic acid (–COOH)');
        else if (ester) add('ester (–COO–)');
        else if (nN.length) add('amide (–CONH–)');
        else if (withEl(a.id, 'Cl').length) add('acid chloride (–COCl)');
        else if (sO.length) add('anhydride or carbonate-type link');
        else if (hasH) add('aldehyde (–CHO)');
        else if (cLinks >= 2) add('ketone (C=O between two carbons)');
      }
      if (tN.length) add('nitrile (–C≡N)');
      if (withEl(a.id, 'C', 3).length) add('triple bond (C≡C)');
      if (a.element === 'C' && !dO.length) for (const o of sO) if (withEl(o.id, 'H').length && !withEl(a.id, 'O', 2).length) add('alcohol or phenol (–OH)');
    }
    if (here === 'O' && around.length === 2 && around.every((n) => n.order === 1 && el.get(n.id) === 'C')) {
      const carbonyl = around.some((n) => withEl(n.id, 'O', 2).length);
      if (!carbonyl) add('ether (C–O–C)');
    }
    if (here === 'N') {
      const carbons = withEl(a.id, 'C', 1).length, amideN = around.some((n) => el.get(n.id) === 'C' && withEl(n.id, 'O', 2).length);
      if (carbons && !amideN && around.every((n) => n.order === 1)) add('amine (–N)');
    }
    if (here === 'S') {
      if (withEl(a.id, 'H').length) add('thiol (–SH)');
      else if (withEl(a.id, 'O', 2).length >= 1 || withEl(a.id, 'O').length) add('sulfur–oxygen group');
      else if (withEl(a.id, 'C').length === 2) add('sulfide (C–S–C)');
    }
    if (['F', 'Cl', 'Br', 'I'].includes(here) && around.some((n) => el.get(n.id) === 'C')) add(`carbon–${elementBySymbol[here].name.toLowerCase()} bond (halogen)`);
    if (here === 'P' && withEl(a.id, 'O').length >= 3) add('phosphate group');
  }
  for (const b of s.bonds) if (b.order === 2 && el.get(b.a) === 'C' && el.get(b.b) === 'C') add('double bond (C=C)');
  return [...found.keys()];
}

export function ringCount(s: Structure) {
  const heavy = s.atoms.filter((a) => a.element !== 'H').map((a) => a.id), set = new Set(heavy);
  const bonds = s.bonds.filter((b) => set.has(b.a) && set.has(b.b)).length;
  return bonds - heavy.length + fragmentsOf(s, set);
}
function fragmentsOf(s: Structure, keep: Set<number>) {
  const parent = new Map<number, number>([...keep].map((id) => [id, id]));
  const find = (x: number): number => (parent.get(x) === x ? x : (parent.set(x, find(parent.get(x)!)), parent.get(x)!));
  for (const b of s.bonds) if (keep.has(b.a) && keep.has(b.b)) parent.set(find(b.a), find(b.b));
  return new Set([...keep].map(find)).size;
}

/** Degrees of unsaturation (rings plus double bonds, a triple counting as two), for molecules of C, H, N, O, S, P and halogens. */
export function unsaturation(s: Structure): number | null {
  const c = atomCounts(s);
  const known = ['C', 'H', 'N', 'O', 'S', 'P', 'F', 'Cl', 'Br', 'I'];
  if (Object.keys(c).some((k) => !known.includes(k)) || !c.C || fragments(s) !== 1) return null;
  const halogens = (c.F ?? 0) + (c.Cl ?? 0) + (c.Br ?? 0) + (c.I ?? 0);
  const value = (2 * c.C + 2 + (c.N ?? 0) + (c.P ?? 0) - (c.H ?? 0) - halogens) / 2;
  return Number.isInteger(value) && value >= 0 ? value : null;
}

export function structureInfo(s: Structure, selfKey?: string): StructureInfo {
  const counts = atomCounts(s), total = molarMass(s);
  const composition = Object.entries(counts).map(([symbol, count]) => ({
    symbol, name: elementBySymbol[symbol]?.name ?? symbol, count,
    percent: total ? (count * (atomicMass[symbol] ?? 0) / total) * 100 : 0,
  })).sort((a, b) => b.percent - a.percent);
  const f = formula(s);
  const isomers = knownMolecules.filter((m) => m.key !== selfKey && m.structure.atoms.length === s.atoms.length && formula(m.structure) === f && !sameMolecule(m.structure, s)).map((m) => m.name);
  return { groups: functionalGroups(s), rings: ringCount(s), unsaturation: unsaturation(s), composition, isomers, heavyAtoms: s.atoms.filter((a) => a.element !== 'H').length };
}
