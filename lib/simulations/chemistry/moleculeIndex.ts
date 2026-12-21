import { subscript, formula, type Structure } from './builder';
import { knownMolecules } from './kit';
import { molecularAliases } from './library';
import { moleculeReferences } from '@/lib/seo/molecules';
import { molecules } from './model';
import { solidStructures } from './solidStructures';

// The one list of molecules the app shows: every molecule in the kit's library, plus the shapes
// chart's molecules and ions that the library does not have. Each entry says which 3D page opens it.

export type MoleculeEntry = {
  id: string; name: string; group: string; formula: string; search: string;
  /** Only library molecules have a structure for a thumbnail; chart-only ions show their formula. */
  key?: string; href: string;
  /** Position in the shapes chart (molecules, then solids) when it opens as a VSEPR or crystal model. */
  modelIndex?: number;
};


const norm = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '');

let cache: MoleculeEntry[] | null = null;
export function moleculeIndex(): MoleculeEntry[] {
  if (cache) return cache;
  const byName = new Map(moleculeReferences.map((m) => [norm(m.name), m]));
  const used = new Set<string>();
  const out: MoleculeEntry[] = knownMolecules.map((m) => {
    const ref = byName.get(norm(m.name));
    if (ref) used.add(ref.slug);
    const f = subscript(formula(m.structure));
    return {
      id: `lib:${m.key}`, key: m.key, modelIndex: ref?.index, name: m.name, group: m.group ?? 'Small molecules', formula: ref?.formula ?? f, // the chart's textbook spelling (NH₃) beats Hill order (H₃N)
      href: ref ? `#molecule=${ref.slug}` : `#library=${encodeURIComponent(m.key)}`,
      search: norm([m.name, ...(molecularAliases[m.name] ?? []), formula(m.structure), f, ref?.formula ?? ''].join(' ')),
    };
  });
  for (const ref of moleculeReferences) {
    if (used.has(ref.slug)) continue;
    out.push({ id: `ref:${ref.slug}`, modelIndex: ref.index, name: ref.name, group: ref.isIon ? 'Ions' : 'More shapes', formula: ref.formula, href: `#molecule=${ref.slug}`, search: norm(`${ref.name} ${ref.formula} ${ref.asciiFormula} ${ref.shape}`) });
  }
  // Crystal structures (salt, diamond...) used to be in the 3D page's own picker; they live here now.
  solidStructures.forEach((solid, i) => out.push({ modelIndex: molecules.length + i, id: `solid:${solid.layout}:${solid.name}`, name: solid.name, group: 'Solids and crystals', formula: solid.formula, href: `#solid=${solid.layout}&name=${encodeURIComponent(solid.name)}`, search: norm(`${solid.name} ${solid.formula} ${solid.family}`) }));
  return (cache = out);
}

export const moleculeGroups = () => {
  const order: string[] = [];
  for (const m of moleculeIndex()) if (!order.includes(m.group)) order.push(m.group);
  const first = ['Starters', 'Everyday molecules', 'Small molecules'];
  return [...first.filter((g) => order.includes(g)), ...order.filter((g) => !first.includes(g))];
};

export const structureOf = (key: string): Structure | undefined => knownMolecules.find((m) => m.key === key)?.structure;
