import { elements } from './elements';

// Element flashcards: multiple choice with four options. Pure, so the tests can seed the random source.
export type QuizMode = 'symbol-name' | 'name-symbol' | 'number-symbol' | 'family' | 'group' | 'period';
export type Question = { symbol: string; prompt: string; answer: string; options: string[]; mode: QuizMode };
export const quizModes: { id: QuizMode; label: string }[] = [
  { id: 'symbol-name', label: 'Symbol → name' }, { id: 'name-symbol', label: 'Name → symbol' },
  { id: 'number-symbol', label: 'Number → symbol' }, { id: 'family', label: 'Element → family' },
  { id: 'group', label: 'Element → group' }, { id: 'period', label: 'Element → period' },
];
// Quiz on the first 54 elements plus the common ones after, which is what a course covers.
export const quizPool = elements.filter((e) => e.number <= 54 || ['Cs', 'Ba', 'W', 'Pt', 'Au', 'Hg', 'Pb', 'U'].includes(e.symbol));

export function shuffle<T>(list: T[], random: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

export const ROUND_LENGTH = 60;

/** `used` holds the symbols already asked this round, so a round of up to 62 questions never repeats an element. */
export function makeQuestion(mode: QuizMode, random: () => number = Math.random, used: ReadonlySet<string> = new Set()): Question {
  // Lanthanides and actinides are not in a numbered group, so group questions skip them.
  const usable = mode === 'group' ? quizPool.filter((e) => e.family !== 'Lanthanide' && e.family !== 'Actinide') : quizPool;
  const fresh = usable.filter((e) => !used.has(e.symbol));
  const from = fresh.length ? fresh : usable;
  const el = from[Math.floor(random() * from.length)];
  const pick = (value: (e: typeof el) => string) => {
    const pool = [...new Set(usable.filter((e) => value(e) !== value(el)).map(value))];
    return shuffle([value(el), ...shuffle(pool, random).slice(0, 3)], random);
  };
  if (mode === 'symbol-name') return { symbol: el.symbol, mode, prompt: `What is the name of ${el.symbol}?`, answer: el.name, options: pick((e) => e.name) };
  if (mode === 'name-symbol') return { symbol: el.symbol, mode, prompt: `What is the symbol for ${el.name}?`, answer: el.symbol, options: pick((e) => e.symbol) };
  if (mode === 'number-symbol') return { symbol: el.symbol, mode, prompt: `Which element has atomic number ${el.number}?`, answer: el.symbol, options: pick((e) => e.symbol) };
  if (mode === 'group') return { symbol: el.symbol, mode, prompt: `Which group is ${el.name} (${el.symbol}) in?`, answer: `Group ${el.column}`, options: pick((e) => `Group ${e.column}`) };
  if (mode === 'period') return { symbol: el.symbol, mode, prompt: `Which period (row) is ${el.name} (${el.symbol}) in?`, answer: `Period ${el.period}`, options: pick((e) => `Period ${e.period}`) };
  return { symbol: el.symbol, mode, prompt: `Which family is ${el.name} (${el.symbol}) in?`, answer: el.family, options: pick((e) => e.family) };
}
