export type Level = 1 | 2 | 3;
export type Question = { id: string; prompt: string; options: string[]; answer: string; explain: string; level: Level };

/** FNV-1a, so the same question keeps the same id and option order on every device and release. */
export function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
const byHash = <T>(list: T[], seed: string) => [...list].sort((a, b) => hash(seed + String(a)) - hash(seed + String(b)));

/** Collects questions, dropping repeats and any that cannot offer at least one wrong option. */
export function bank() {
  const list: Question[] = [];
  const seen = new Set<string>();
  function ask(level: Level, prompt: string, answer: string | number, wrong: (string | number)[], explain = "") {
    const right = String(answer);
    const others = byHash([...new Set(wrong.map(String))].filter((w) => w !== right), prompt).slice(0, 3);
    if (seen.has(prompt) || !others.length) return;
    seen.add(prompt);
    list.push({ id: hash(prompt).toString(36), prompt, answer: right, options: byHash([right, ...others], prompt + "?"), explain: explain || `Answer: ${right}.`, level });
  }
  /** A numeric question: the wrong options are near misses of the right value. */
  function num(level: Level, prompt: string, value: number, unit = "", explain = "") {
    const tidy = (n: number) => Number(n.toFixed(2));
    const show = (n: number) => `${tidy(n)}${unit ? ` ${unit}` : ""}`;
    const step = Math.max(Number.isInteger(value) ? 1 : 0.5, Math.abs(value) * 0.1);
    const near = [value * 2, value / 2, value + step, value - step, value + step * 2, value * 10]
      .filter((n) => value < 0 || n > 0).filter((n) => tidy(n) !== tidy(value));
    ask(level, prompt, show(value), near.map(show), explain);
  }
  /** A table of pairs, asked in one or both directions. Wrong options come from the same column. */
  function pairs(level: Level, rows: readonly (readonly [string, string])[], forward: (a: string) => string, backward?: (b: string) => string) {
    for (const [a, b] of rows) {
      ask(level, forward(a), b, rows.map((r) => r[1]), `${a}: ${b}.`);
      // A backward question needs exactly one right answer.
      if (backward && rows.filter((r) => r[1] === b).length === 1) ask(level, backward(b), a, rows.map((r) => r[0]), `${a}: ${b}.`);
    }
  }
  return { list, ask, num, pairs };
}
export type Bank = ReturnType<typeof bank>;
export const table = (text: string) => text.trim().split(";").map((row) => row.trim().split("|") as [string, string]);
