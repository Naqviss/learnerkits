import { elements } from './elements';

// Group (column) comparison for the periodic table. Which elements belong to a group, and how many
// are metals, come from the element data; the short descriptions are written here per group.

export type GroupInfo = {
  group: number; name: string;
  /** Valence electrons (main groups) or null where it varies (groups 3–12). */
  valence: number | null;
  /** Usual ion charge of a main-group ion, or null when it varies or the group rarely forms ions. */
  charge: number | null;
  summary: string; examples: string[];
};

const transition = 'Hard, dense metals that form ions with more than one charge, often coloured compounds, and are common catalysts.';
const info: [number, string, number | null, number | null, string, string[]][] = [
  [1, 'Alkali metals', 1, 1, 'Soft, shiny metals (hydrogen is a nonmetal gas). They react with water, more violently going down the group.', ['NaCl', 'KOH']],
  [2, 'Alkaline earth metals', 2, 2, 'Harder and denser than group 1 and less reactive. Magnesium and calcium are common in rocks, bones and plants.', ['MgO', 'CaCO₃']],
  [3, 'Scandium group', null, null, transition, ['Sc₂O₃']],
  [4, 'Titanium group', null, null, transition, ['TiO₂']],
  [5, 'Vanadium group', null, null, transition, ['V₂O₅']],
  [6, 'Chromium group', null, null, transition, ['Cr₂O₃']],
  [7, 'Manganese group', null, null, transition, ['MnO₂', 'KMnO₄']],
  [8, 'Iron group', null, null, transition, ['Fe₂O₃']],
  [9, 'Cobalt group', null, null, transition, ['CoCl₂']],
  [10, 'Nickel group', null, null, transition, ['NiCl₂']],
  [11, 'Coinage metals', null, null, 'Copper, silver and gold: good electrical conductors that resist corrosion, used in wiring, coins and jewellery.', ['CuSO₄', 'AgCl']],
  [12, 'Zinc group', null, null, 'Zinc, cadmium and mercury. They usually form +2 ions, and mercury is the only metal that is liquid at room temperature.', ['ZnCl₂']],
  [13, 'Boron group', 3, 3, 'Boron is a metalloid; the rest are metals. Aluminium is the most abundant metal in Earth’s crust.', ['Al₂O₃', 'BF₃']],
  [14, 'Carbon group', 4, null, 'Changes from nonmetal (carbon) through metalloids (silicon, germanium) to metals (tin, lead). Atoms form four bonds.', ['CH₄', 'CO₂', 'SiO₂']],
  [15, 'Nitrogen group', 5, -3, 'Nitrogen is an unreactive gas that makes up most of the air; the rest are solids. Atoms often form three bonds.', ['NH₃', 'PH₃']],
  [16, 'Oxygen group', 6, -2, 'Oxygen is a gas; sulfur and the rest are solids. Atoms form two bonds, as in water and hydrogen sulfide.', ['H₂O', 'H₂S', 'SO₂']],
  [17, 'Halogens', 7, -1, 'Reactive nonmetals: fluorine and chlorine are gases, bromine is a liquid and iodine is a solid. Atoms form one bond or gain one electron.', ['HCl', 'NaCl']],
  [18, 'Noble gases', 8, null, 'Very unreactive gases made of single atoms, because their outer shell is already full (helium has two electrons).', ['XeF₂']],
];
export const groupInfos: GroupInfo[] = info.map(([group, name, valence, charge, summary, examples]) => ({ group, name, valence: group === 18 ? 8 : valence, charge, summary, examples }));

/** Elements in a group, top to bottom. The lanthanides and actinides are left out (they sit in rows 9–10). */
export const groupMembers = (group: number) => elements.filter((e) => e.column === group && e.row <= 7).sort((a, b) => a.number - b.number);

const metalFamilies = new Set(['Alkali metal', 'Alkaline earth', 'Transition metal', 'Post-transition metal']);
export function metalCounts(group: number) {
  const members = groupMembers(group);
  return {
    metals: members.filter((e) => metalFamilies.has(e.family)).length,
    metalloids: members.filter((e) => e.family === 'Metalloid').length,
    nonmetals: members.filter((e) => !metalFamilies.has(e.family) && e.family !== 'Metalloid').length,
  };
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const sup = (n: number) => `${Math.abs(n) > 1 ? Math.abs(n) : ''}${n > 0 ? '⁺' : '⁻'}`.replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)]);
const ionText = (g: GroupInfo) => g.charge !== null ? `${sup(g.charge)} ion (${g.charge > 0 ? 'lose' : 'gain'} ${Math.abs(g.charge)})` : g.group === 18 ? 'None (rarely react)' : g.group === 14 ? 'Usually shares four electrons' : 'Varies (several charges)';

export type GroupRow = { label: string; a: string; b: string };
export type GroupComparison = { a: GroupInfo; b: GroupInfo; rows: GroupRow[]; takeaway: string };

/** A short side-by-side of two groups plus one sentence on how they differ. */
export function compareGroups(first: number, second: number): GroupComparison {
  const a = groupInfos[first - 1], b = groupInfos[second - 1];
  const list = (g: number) => groupMembers(g).map((e) => e.symbol).join(', ');
  const kind = (g: number) => { const m = metalCounts(g); return [m.metals && `${m.metals} metal${m.metals > 1 ? 's' : ''}`, m.metalloids && `${m.metalloids} metalloid${m.metalloids > 1 ? 's' : ''}`, m.nonmetals && `${m.nonmetals} nonmetal${m.nonmetals > 1 ? 's' : ''}`].filter(Boolean).join(', '); };
  const rows: GroupRow[] = [
    { label: 'Elements', a: list(a.group), b: list(b.group) },
    { label: 'Type', a: kind(a.group), b: kind(b.group) },
    { label: 'Valence electrons', a: a.valence !== null ? String(a.valence) : 'Varies', b: b.valence !== null ? String(b.valence) : 'Varies' },
    { label: 'Usual ion', a: ionText(a), b: ionText(b) },
    { label: 'Examples', a: a.examples.join(', '), b: b.examples.join(', ') },
  ];
  let takeaway: string;
  if (a.group === b.group) takeaway = 'These are the same group.';
  else if (a.charge !== null && b.charge !== null && a.charge * b.charge < 0) {
    const x = Math.abs(b.charge), y = Math.abs(a.charge), d = gcd(x, y);
    takeaway = `Group ${a.group} atoms ${a.charge > 0 ? 'lose' : 'gain'} ${Math.abs(a.charge)} electron${Math.abs(a.charge) > 1 ? 's' : ''} and group ${b.group} atoms ${b.charge > 0 ? 'lose' : 'gain'} ${Math.abs(b.charge)}, so they combine into ionic compounds in a ${x / d}:${y / d} ratio.`;
  } else if (a.group >= 3 && a.group <= 12 && b.group >= 3 && b.group <= 12) takeaway = 'Both are transition metals, so they are alike in many ways; look at the elements and examples to tell them apart.';
  else if (a.charge !== null && b.charge !== null && a.charge * b.charge > 0) takeaway = `Both tend to ${a.charge > 0 ? 'lose' : 'gain'} electrons, but ${a.charge > 0 ? (a.group < b.group ? `group ${a.group} loses ${Math.abs(a.charge)} and group ${b.group} loses ${Math.abs(b.charge)}` : `group ${b.group} loses ${Math.abs(b.charge)} and group ${a.group} loses ${Math.abs(a.charge)}`) : `group ${a.group} gains ${Math.abs(a.charge)} and group ${b.group} gains ${Math.abs(b.charge)}`}, so their compounds have different formulas.`;
  else takeaway = `Group ${a.group} has ${a.valence ?? 'a varying number of'} valence electron${a.valence === 1 ? '' : 's'} and group ${b.group} has ${b.valence ?? 'a varying number of'}, which is why their chemistry differs.`;
  return { a, b, rows, takeaway };
}
