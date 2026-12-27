import { elements } from './elements';
import { formula } from './builder';
import { knownMolecules, reactions } from './kit';
import { quizPool } from './quiz';
import { moleculeAbout } from '@/lib/seo/molecule-about';
import { moleculeReferences } from '@/lib/seo/molecules';

// Fixed question banks for the practice tests. Every question here comes from the app's own data
// (the molecule library, the reaction list, the element table, the reference pages), one question per
// item, so each has a stable id and the tests can count how many distinct questions exist.

export type BankItem = { id: string; prompt: string; answer: string; pool: string[]; explain: string };
export type BankTopic = 'formulas' | 'families' | 'states' | 'periodic' | 'coefficients';

const sub = (text: string) => text.replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[Number(d)]);
const formulaText = (name: string) => sub(formula(knownMolecules.find((m) => m.key === name)!.structure));
const lower = (name: string) => (/^[A-Z][a-z]/.test(name) && !/^(Vitamin|Glucose)/.test(name) ? name.charAt(0).toLowerCase() + name.slice(1) : name);

function formulaBank(): BankItem[] {
  const all = knownMolecules.map((m) => ({ name: m.name, text: sub(formula(m.structure)), atoms: m.structure.atoms.length }));
  return all.map((m) => ({
    id: `formula:${m.name}`,
    prompt: `What is the molecular formula of ${lower(m.name)}?`,
    answer: m.text,
    // Distractors of a similar size, so the answer cannot be guessed from the length alone.
    pool: (() => { const near = all.filter((o) => Math.abs(o.atoms - m.atoms) <= 4 && o.text !== m.text); return (near.length >= 3 ? near : [...all].sort((a, b) => Math.abs(a.atoms - m.atoms) - Math.abs(b.atoms - m.atoms)).slice(0, 8)).map((o) => o.text); })(),
    explain: `${m.name} is ${m.text}: count each element's atoms in its structure.`,
  }));
}

function familyBank(): BankItem[] {
  const withFamily = knownMolecules.filter((m) => m.family);
  const families = [...new Set(withFamily.map((m) => m.family!))];
  return withFamily.map((m) => ({
    id: `family:${m.name}`,
    prompt: `Which family of compounds does ${lower(m.name)} (${formulaText(m.key)}) belong to?`,
    answer: m.family!,
    pool: families,
    explain: `${m.name} is classed as ${m.family!.toLowerCase()}.`,
  }));
}

function stateBank(): BankItem[] {
  const out: BankItem[] = [];
  for (const [key, about] of Object.entries(moleculeAbout)) {
    if (about.state !== 'gas' && about.state !== 'liquid' && about.state !== 'solid') continue;
    const ref = moleculeReferences.find((m) => m.formula === key);
    if (!ref) continue;
    const answer = about.state.charAt(0).toUpperCase() + about.state.slice(1);
    out.push({
      id: `state:${ref.slug}`, prompt: `At room temperature, is ${ref.name.toLowerCase()} (${ref.formula}) a gas, a liquid or a solid?`,
      answer, pool: ['Gas', 'Liquid', 'Solid'], explain: `${ref.name} is a ${about.state} at room temperature.${about.stateNote ? ` ${about.stateNote}` : ''}`,
    });
  }
  return out;
}

const groupOf = (e: (typeof elements)[number]) => e.column;
const isFBlock = (e: (typeof elements)[number]) => e.family === 'Lanthanide' || e.family === 'Actinide';
function periodicBank(): BankItem[] {
  const out: BankItem[] = [];
  const pool = quizPool.filter((e) => !isFBlock(e));
  const groups = Array.from({ length: 18 }, (_, i) => `Group ${i + 1}`), periods = [1, 2, 3, 4, 5, 6, 7].map((p) => `Period ${p}`);
  for (const e of pool) {
    out.push({ id: `group:${e.symbol}`, prompt: `Which group is ${e.name} (${e.symbol}) in?`, answer: `Group ${groupOf(e)}`, pool: groups, explain: `${e.name} sits in column ${groupOf(e)} of the periodic table.` });
    out.push({ id: `period:${e.symbol}`, prompt: `Which period (row) is ${e.name} (${e.symbol}) in?`, answer: `Period ${e.period}`, pool: periods.slice(0, 6), explain: `${e.name} has atomic number ${e.number}, which puts it in period ${e.period}.` });
    out.push({ id: `place:${e.symbol}`, prompt: `Which element is in group ${groupOf(e)}, period ${e.period}?`, answer: e.symbol, pool: pool.map((x) => x.symbol), explain: `Group ${groupOf(e)} and period ${e.period} is ${e.name} (${e.symbol}).` });
    const main = groupOf(e) <= 2 || groupOf(e) >= 13;
    if (main && e.number > 2) {
      const valence = groupOf(e) <= 2 ? groupOf(e) : groupOf(e) - 10;
      out.push({ id: `valence:${e.symbol}`, prompt: `How many valence electrons does ${e.name} (${e.symbol}) have?`, answer: String(valence), pool: ['1', '2', '3', '4', '5', '6', '7', '8'], explain: `${e.name} is in group ${groupOf(e)}, so it has ${valence} valence electron${valence === 1 ? '' : 's'}.` });
    }
  }
  return out;
}

function coefficientBank(): BankItem[] {
  const out: BankItem[] = [];
  for (const r of reactions) {
    const parts = [...r.reactants.map((t) => ({ t, side: 0 })), ...r.products.map((t) => ({ t, side: 1 }))];
    const balanced = `${r.reactants.map(([n, m]) => `${n === 1 ? '' : `${n} `}${m}`).join(' + ')} → ${r.products.map(([n, m]) => `${n === 1 ? '' : `${n} `}${m}`).join(' + ')}`;
    parts.forEach(({ t: [n, m] }, index) => {
      const text = (side: number) => parts.filter((p) => p.side === side).map((p) => `${parts.indexOf(p) === index ? '?' : p.t[0] === 1 ? '' : p.t[0]} ${p.t[1]}`.trim()).join(' + ');
      out.push({
        id: `coef:${r.id}:${index}`,
        prompt: `${r.name}: what number replaces the ? when this equation is balanced?  ${text(0)} → ${text(1)}`,
        answer: String(n), pool: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'].filter((v) => Number(v) <= Math.max(6, n + 2)),
        explain: `Balanced: ${balanced}. Each element has the same number of atoms on both sides.`,
      });
    });
  }
  return out;
}

const builders: Record<BankTopic, () => BankItem[]> = { formulas: formulaBank, families: familyBank, states: stateBank, periodic: periodicBank, coefficients: coefficientBank };
const cache: Partial<Record<BankTopic, BankItem[]>> = {};
export const bankItems = (topic: BankTopic): BankItem[] => (cache[topic] ??= builders[topic]());
export const bankSize = () => (Object.keys(builders) as BankTopic[]).reduce((n, t) => n + bankItems(t).length, 0);
