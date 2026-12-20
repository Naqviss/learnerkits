import { elements, neutralValences } from './elements';
import { makeQuestion, quizModes, quizPool, shuffle } from './quiz';
import { formula } from './builder';
import { atomicMass, knownMolecules, molarMass, molecule, reactions, type Reaction } from './kit';
import { bankItems, type BankTopic } from './bank';
import { angleShort, coreMoleculeSlugs, moleculeReferences } from '@/lib/seo/molecules';

// Pure practice logic: flashcard decks and spaced repetition, the exam question bank, the
// balancing game and the formula mass calculator. Every answer comes from the app's own data
// (elements, the VSEPR dataset, the molecule library), so the practice can never disagree with
// the rest of the app. Pure, so the tests can seed the random source.

// ---------------------------------------------------------------- Flashcards

export type Card = { id: string; front: string; back: string; note?: string };
export type Deck = { id: string; title: string; detail: string; cards: Card[] };

/** Common ions taught in school chemistry: name, formula. */
export const commonIons: [string, string][] = [
  ['hydrogen', 'H⁺'], ['lithium', 'Li⁺'], ['sodium', 'Na⁺'], ['potassium', 'K⁺'], ['silver', 'Ag⁺'], ['ammonium', 'NH₄⁺'], ['copper(I)', 'Cu⁺'],
  ['magnesium', 'Mg²⁺'], ['calcium', 'Ca²⁺'], ['barium', 'Ba²⁺'], ['zinc', 'Zn²⁺'], ['copper(II)', 'Cu²⁺'], ['iron(II)', 'Fe²⁺'], ['lead(II)', 'Pb²⁺'],
  ['iron(III)', 'Fe³⁺'], ['aluminium', 'Al³⁺'],
  ['fluoride', 'F⁻'], ['chloride', 'Cl⁻'], ['bromide', 'Br⁻'], ['iodide', 'I⁻'], ['hydroxide', 'OH⁻'], ['nitrate', 'NO₃⁻'], ['nitrite', 'NO₂⁻'],
  ['hydrogen carbonate', 'HCO₃⁻'], ['acetate (ethanoate)', 'CH₃COO⁻'], ['cyanide', 'CN⁻'], ['permanganate', 'MnO₄⁻'],
  ['oxide', 'O²⁻'], ['sulfide', 'S²⁻'], ['sulfate', 'SO₄²⁻'], ['sulfite', 'SO₃²⁻'], ['carbonate', 'CO₃²⁻'], ['dichromate', 'Cr₂O₇²⁻'],
  ['phosphate', 'PO₄³⁻'],
];
const ionName = (name: string) => `${name} ion`;

const coreShapes = moleculeReferences.filter((m) => coreMoleculeSlugs.has(m.slug));

export const decks: Deck[] = [
  {
    id: 'symbols', title: 'Element symbols', detail: 'Name → symbol, in atomic-number order',
    cards: quizPool.map((e) => ({ id: `sym:${e.symbol}`, front: e.name, back: e.symbol, note: `Atomic number ${e.number} · ${e.family}` })),
  },
  {
    id: 'ions', title: 'Common ions', detail: 'Name → formula with charge',
    cards: commonIons.map(([name, formula]) => ({ id: `ion:${formula}`, front: `The ${ionName(name)}`, back: formula })),
  },
  {
    id: 'bonds', title: 'Usual number of bonds', detail: 'How many covalent bonds an atom usually forms',
    cards: Object.entries(neutralValences).map(([symbol, list]) => {
      const name = elements.find((e) => e.symbol === symbol)!.name;
      const back = list.length === 1 ? `${list[0]} ${list[0] === 1 ? 'bond' : 'bonds'}` : `${list.slice(0, -1).join(', ')} or ${list.at(-1)} bonds`;
      return { id: `bond:${symbol}`, front: `${name} (${symbol})`, back, note: list.length > 1 ? `${list[0]} is most common; more is possible in compounds with O or F (expanded octet).` : undefined };
    }),
  },
  {
    id: 'shapes', title: 'Molecule shapes', detail: 'Formula → VSEPR shape and bond angle',
    cards: coreShapes.map((m) => ({ id: `shape:${m.slug}`, front: `${m.formula} (${m.name})`, back: m.shape, note: `${m.axe} · ${m.bondAngle} · ${m.lonePairs} lone ${m.lonePairs === 1 ? 'pair' : 'pairs'} on ${m.center}` })),
  },
];

/** Leitner boxes 1–5: a known card moves up a box and waits longer; a missed card drops to box 1 (tomorrow). */
export const BOX_DAYS = [0, 1, 3, 7, 14, 30];
export const MASTERED_BOX = 4;
export type CardState = { box: number; due: number };
export type CardBook = Record<string, CardState>;

export function review(book: CardBook, id: string, knew: boolean, today: number): CardBook {
  const box = knew ? Math.min(5, (book[id]?.box ?? 0) + 1) : 1;
  return { ...book, [id]: { box, due: today + BOX_DAYS[box] } };
}

/** Cards to study today: everything due (oldest first), then up to `fresh` cards never seen. */
export function studyQueue(deck: Deck, book: CardBook, today: number, fresh = 10): Card[] {
  const due = deck.cards.filter((c) => book[c.id] && book[c.id].due <= today).sort((a, b) => book[a.id].due - book[b.id].due || book[a.id].box - book[b.id].box);
  const unseen = deck.cards.filter((c) => !book[c.id]).slice(0, fresh);
  return [...due, ...unseen];
}

export function deckStats(deck: Deck, book: CardBook, today: number) {
  let seen = 0, mastered = 0, due = 0;
  for (const c of deck.cards) {
    const s = book[c.id];
    if (!s) continue;
    seen++;
    if (s.box >= MASTERED_BOX) mastered++;
    if (s.due <= today) due++;
  }
  return { total: deck.cards.length, seen, mastered, due };
}

// ---------------------------------------------------------------- Exam practice

export type Topic = 'elements' | 'shapes' | 'angles' | 'polarity' | 'hybridization' | 'bonds' | 'ions' | 'mass' | BankTopic;
export const topics: { id: Topic; label: string }[] = [
  { id: 'elements', label: 'Elements' }, { id: 'ions', label: 'Ions' }, { id: 'bonds', label: 'Bonding' },
  { id: 'shapes', label: 'VSEPR shapes' }, { id: 'angles', label: 'Bond angles' }, { id: 'polarity', label: 'Polarity' },
  { id: 'hybridization', label: 'Hybridization' }, { id: 'mass', label: 'Molar mass' },
  { id: 'formulas', label: 'Formulas' }, { id: 'families', label: 'Compound families' }, { id: 'states', label: 'States of matter' },
  { id: 'periodic', label: 'Periodic table' }, { id: 'coefficients', label: 'Balancing' },
];
export type ExamQuestion = { id: string; topic: Topic; prompt: string; answer: string; options: string[]; explain: string };

const pickOne = <T,>(list: T[], random: () => number) => list[Math.floor(random() * list.length)];
function choices(answer: string, pool: string[], random: () => number, count = 4) {
  const others = shuffle([...new Set(pool.filter((p) => p !== answer))], random).slice(0, count - 1);
  return shuffle([answer, ...others], random);
}
const molecular = coreShapes.filter((m) => !m.isIon);
const massMolecules = knownMolecules.filter((m) => m.structure.atoms.length <= 30 && molarMass(m.structure) !== null);
const singleValence = Object.entries(neutralValences).filter(([, v]) => v.length === 1);

export function makeExamQuestion(topic: Topic, random: () => number = Math.random): ExamQuestion {
  switch (topic) {
    case 'formulas': case 'families': case 'states': case 'periodic': case 'coefficients': {
      const item = pickOne(bankItems(topic), random);
      return { id: item.id, topic, prompt: item.prompt, answer: item.answer, options: choices(item.answer, item.pool, random), explain: item.explain };
    }
    case 'elements': {
      const q = makeQuestion(pickOne(quizModes, random).id, random);
      const e = elements.find((x) => x.symbol === q.symbol)!;
      return { id: `el:${q.mode}:${q.symbol}`, topic, prompt: q.prompt, answer: q.answer, options: q.options, explain: `${e.name} (${e.symbol}): atomic number ${e.number}, ${e.family.toLowerCase()}.` };
    }
    case 'ions': {
      const [name, formula] = pickOne(commonIons, random);
      return { id: `ion:${formula}`, topic, prompt: `What is the formula of the ${ionName(name)}?`, answer: formula, options: choices(formula, commonIons.map(([, f]) => f), random), explain: `The ${ionName(name)} is ${formula}.` };
    }
    case 'bonds': {
      const [symbol, [n]] = pickOne(singleValence, random);
      const name = elements.find((e) => e.symbol === symbol)!.name;
      return { id: `bond:${symbol}`, topic, prompt: `How many covalent bonds does a neutral ${name} atom usually form?`, answer: String(n), options: ['1', '2', '3', '4'], explain: `${name} usually forms ${n} ${n === 1 ? 'bond' : 'bonds'}, which completes its outer shell.` };
    }
    case 'shapes': {
      const m = pickOne(coreShapes, random);
      return { id: `shape:${m.slug}`, topic, prompt: `What is the molecular shape of ${m.formula}?`, answer: m.shape, options: choices(m.shape, coreShapes.map((x) => x.shape), random), explain: `${m.center} has ${m.bondingPairs} bonding ${m.bondingPairs === 1 ? 'domain' : 'domains'} and ${m.lonePairs} lone ${m.lonePairs === 1 ? 'pair' : 'pairs'} (${m.axe}), so ${m.formula} is ${m.shape.toLowerCase()}.` };
    }
    case 'angles': {
      const m = pickOne(coreShapes, random), answer = angleShort(m);
      return { id: `angle:${m.slug}`, topic, prompt: `What is the bond angle in ${m.formula}?`, answer, options: choices(answer, coreShapes.map(angleShort), random), explain: `${m.formula} is ${m.shape.toLowerCase()} (${m.axe}): ${m.bondAngle}.` };
    }
    case 'polarity': {
      const m = pickOne(molecular, random);
      return { id: `pol:${m.slug}`, topic, prompt: `Is ${m.formula} polar or nonpolar?`, answer: m.polarity, options: ['Polar', 'Nonpolar'], explain: m.polarity === 'Nonpolar' ? `${m.formula} is ${m.shape.toLowerCase()} and symmetric, so its bond dipoles cancel.` : `${m.formula} is ${m.shape.toLowerCase()}: the lone ${m.lonePairs === 1 ? 'pair makes' : 'pairs make'} it lopsided, so the bond dipoles do not cancel.` };
    }
    case 'hybridization': {
      const m = pickOne(coreShapes.filter((x) => x.hybridization), random);
      return { id: `hyb:${m.slug}`, topic, prompt: `What is the hybridization of ${m.center} in ${m.formula}?`, answer: m.hybridization!, options: choices(m.hybridization!, ['sp', 'sp²', 'sp³', 'sp³d', 'sp³d²'], random), explain: `${m.center} has ${m.domains} electron domains (${m.electronGeometry.toLowerCase()}), which matches ${m.hybridization}.` };
    }
    case 'mass': {
      const m = pickOne(massMolecules, random), value = molarMass(m.structure)!;
      const answer = `${value.toFixed(1)} g/mol`;
      const near = massMolecules.map((x) => molarMass(x.structure)!).filter((v) => Math.abs(v - value) >= 2).sort((a, b) => Math.abs(a - value) - Math.abs(b - value)).slice(0, 8);
      const formulaText = formulaOf(m.key);
      return { id: `mass:${m.key}`, topic, prompt: `What is the molar mass of ${m.name.toLowerCase().startsWith('vitamin') ? m.name : m.name.toLowerCase()} (${formulaText})?`, answer, options: choices(answer, near.map((v) => `${v.toFixed(1)} g/mol`), random), explain: `Add the atomic masses: ${massBreakdown(m.key)} = ${value.toFixed(2)} g/mol.` };
    }
  }
}

/** The same formula the Builder shows (Hill order), with subscript digits. */
const formulaOf = (key: string) => formula(molecule(key).structure).replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[Number(d)]);
function massBreakdown(key: string) {
  const counts: Record<string, number> = {};
  for (const a of molecule(key).structure.atoms) counts[a.element] = (counts[a.element] ?? 0) + 1;
  return Object.entries(counts).map(([el, n]) => `${n > 1 ? `${n} × ` : ''}${atomicMass[el]} (${el})`).join(' + ');
}

/** A set of `count` questions over the chosen topics, mixed evenly, with no repeated question. */
export function buildExam(chosen: Topic[], count: number, random: () => number = Math.random): ExamQuestion[] {
  const list = chosen.length ? chosen : topics.map((t) => t.id);
  const out: ExamQuestion[] = [], seen = new Set<string>();
  for (let tries = 0; out.length < count && tries < count * 40; tries++) {
    const q = makeExamQuestion(list[out.length % list.length], random);
    if (seen.has(q.id)) continue;
    seen.add(q.id); out.push(q);
  }
  return shuffle(out, random);
}

// ---------------------------------------------------------------- Balancing game

/** Reactions worth balancing: those that are not already balanced with every coefficient at 1. */
export const balancingReactions = reactions.filter((r) => !isBalancedWith(r, [...r.reactants, ...r.products].map(() => 1)));

export type Tally = { element: string; left: number; right: number };
export function tallies(r: Reaction, coefficients: number[]): Tally[] {
  const count = (side: [number, string][], offset: number) => {
    const total: Record<string, number> = {};
    side.forEach(([, key], i) => {
      for (const a of molecule(key).structure.atoms) total[a.element] = (total[a.element] ?? 0) + coefficients[offset + i];
    });
    return total;
  };
  const left = count(r.reactants, 0), right = count(r.products, r.reactants.length);
  return [...new Set([...Object.keys(left), ...Object.keys(right)])].sort().map((element) => ({ element, left: left[element] ?? 0, right: right[element] ?? 0 }));
}
export function isBalancedWith(r: Reaction, coefficients: number[]) {
  return coefficients.every((c) => c >= 1) && tallies(r, coefficients).every((t) => t.left === t.right);
}
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
/** Balanced and in lowest whole numbers (no common factor), as exams expect. */
export function isLowestTerms(coefficients: number[]) {
  return coefficients.reduce(gcd) === 1;
}
/** The textbook coefficients, reactants first. */
export const answerFor = (r: Reaction) => [...r.reactants, ...r.products].map(([n]) => n);

// ---------------------------------------------------------------- Formula mass calculator

export type FormulaResult = { counts: Record<string, number>; mass: number | null; unknown: string[] };
/**
 * Reads a formula such as H2SO4, Ca(OH)2, [Fe(CN)6]3- or CuSO4·5H2O into element counts.
 * Charges at the end are ignored. Throws a readable error for anything it cannot read.
 */
export function parseFormula(input: string): FormulaResult {
  const text = input.trim()
    .replace(/[₀-₉]/g, (d) => String('₀₁₂₃₄₅₆₇₈₉'.indexOf(d)))
    // A charge is only read as one when it is clearly marked: "SO4 2-", "SO4^2-", "SO₄²⁻", after a bracket
    // ("[Fe(CN)6]3-") or a bare sign ("NH4+").
    .replace(/(\s+|\^)\d*[+-]$|(?<=[\])])\d*[+-]$|[⁰¹²³⁴⁵⁶⁷⁸⁹]*[⁺⁻]$|[+-]$/, '')
    .replace(/\s+/g, '');
  if (!text) throw new Error('Type a formula, such as H2SO4.');
  if (text.length > 60) throw new Error('That formula is too long.');
  const counts: Record<string, number> = {};
  for (const part of text.split(/[·.*•]/)) {
    if (!part) throw new Error('Something is missing around the dot.');
    const lead = part.match(/^\d+/), multiplier = lead ? Number(lead[0]) : 1;
    const body = lead ? part.slice(lead[0].length) : part;
    const [group, end] = readGroup(body, 0, null);
    if (end !== body.length) throw new Error(`Could not read “${body.slice(end)}”.`);
    for (const [el, n] of Object.entries(group)) counts[el] = (counts[el] ?? 0) + n * multiplier;
  }
  if (!Object.keys(counts).length) throw new Error('No elements found.');
  const unknown = Object.keys(counts).filter((el) => !elements.some((e) => e.symbol === el));
  if (unknown.length) throw new Error(`Unknown element symbol: ${unknown.join(', ')}. Symbols start with a capital letter (Co is cobalt, CO is carbon monoxide).`);
  const missing = Object.keys(counts).filter((el) => atomicMass[el] === undefined);
  const mass = missing.length ? null : Object.entries(counts).reduce((sum, [el, n]) => sum + atomicMass[el] * n, 0);
  return { counts, mass, unknown: missing };
}

function readGroup(text: string, start: number, close: string | null): [Record<string, number>, number] {
  const counts: Record<string, number> = {};
  let i = start;
  const add = (el: string, n: number) => { counts[el] = (counts[el] ?? 0) + n; };
  while (i < text.length) {
    const ch = text[i];
    if (ch === ')' || ch === ']') {
      if (ch !== close) throw new Error('The brackets do not match.');
      return [counts, i];
    }
    if (ch === '(' || ch === '[') {
      const [inner, end] = readGroup(text, i + 1, ch === '(' ? ')' : ']');
      if (text[end] !== (ch === '(' ? ')' : ']')) throw new Error('A bracket is not closed.');
      i = end + 1;
      const digits = text.slice(i).match(/^\d+/);
      const n = digits ? Number(digits[0]) : 1;
      if (digits) i += digits[0].length;
      for (const [el, c] of Object.entries(inner)) add(el, c * n);
      continue;
    }
    const symbol = text.slice(i).match(/^[A-Z][a-z]?/);
    if (!symbol) throw new Error(`Could not read “${text.slice(i)}”. Start each element with a capital letter.`);
    // Prefer the two-letter symbol only when it is a real element ("Co" cobalt), else read one letter ("Cl" vs "C" + "l" is invalid anyway).
    let el = symbol[0];
    if (el.length === 2 && !elements.some((e) => e.symbol === el)) el = el[0];
    i += el.length;
    const digits = text.slice(i).match(/^\d+/);
    const n = digits ? Number(digits[0]) : 1;
    if (digits) i += digits[0].length;
    if (n < 1 || n > 999) throw new Error('A count must be between 1 and 999.');
    add(el, n);
  }
  if (close) throw new Error('A bracket is not closed.');
  return [counts, i];
}

/** Mass percent of each element, largest first. */
export function percentComposition(counts: Record<string, number>) {
  const total = Object.entries(counts).reduce((sum, [el, n]) => sum + (atomicMass[el] ?? NaN) * n, 0);
  if (!Number.isFinite(total) || total <= 0) return [];
  return Object.entries(counts).map(([element, n]) => ({ element, count: n, mass: atomicMass[element] * n, percent: (atomicMass[element] * n / total) * 100 })).sort((a, b) => b.percent - a.percent);
}
