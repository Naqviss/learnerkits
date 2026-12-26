import type { McqQuestion, NumericQuestion, ShortQuestion } from "./types";

// Pure answer checking for the three question types. No DOM, so the marking rules are unit-tested.

const superDigits = "⁰¹²³⁴⁵⁶⁷⁸⁹";
function superscriptValue(text: string): number {
  let sign = 1, digits = "";
  for (const char of text) { if (char === "⁻") sign = -1; else if (char !== "⁺") digits += superDigits.indexOf(char); }
  return sign * Number(digits);
}

/**
 * Reads a typed number. Accepts 0.25, .25, 1e23, 1.2e-3, 1.2 x 10^23, 1.2 × 10²³, 6.02*10^23, 1,000 and a comma decimal such as 0,25.
 * Returns null when the text is not clearly a number.
 */
export function parseNumber(raw: string): number | null {
  let text = raw.trim().replace(/[−–]/g, "-").replace(/\s+/g, "");
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(text)) text = text.replace(/,/g, "");
  else if (/^-?\d*,\d+$/.test(text)) text = text.replace(",", ".");
  const superscript = text.match(/^(-?\d*\.?\d+)[x×*]?10([⁻⁺]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+)$/i);
  if (superscript) return Number(superscript[1]) * 10 ** superscriptValue(superscript[2]);
  const ascii = text.match(/^(-?\d*\.?\d+)[x×*]{1,2}10\^?\(?([+-]?\d+)\)?$/i);
  if (ascii) return Number(ascii[1]) * 10 ** Number(ascii[2]);
  if (!/^-?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(text)) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

/** Significant figures in what the student typed, or null when it cannot be told (e.g. a bare 250). */
export function sigFigs(raw: string): number | null {
  const text = raw.trim().replace(/[−–]/g, "-").replace(/\s+/g, "");
  const mantissa = text.match(/^-?(\d*\.?\d*)/)?.[1] ?? "";
  if (!mantissa) return null;
  const digits = mantissa.replace(".", "");
  const trimmed = digits.replace(/^0+/, "");
  if (!trimmed) return 1;
  if (!mantissa.includes(".") && /0$/.test(trimmed)) return null;
  return trimmed.length;
}

const superChars = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const toSuperscript = (n: number) => `${n < 0 ? "⁻" : ""}${String(Math.abs(n)).split("").map((digit) => superChars[Number(digit)]).join("")}`;

/** The answer as the student sees it after marking: to the question's own significant figures (4 when it names none), so "1.38095" never shows for a 2 s.f. question. */
export const displayAnswer = (question: Pick<NumericQuestion, "answer" | "sf">) => formatValue(Number(question.answer.toPrecision(question.sf ?? 4)));

/** A number as it is written in a mark scheme: 0.25, 12.5, 6.02 × 10²³, 1 × 10⁻¹⁴. */
export function formatValue(value: number): string {
  if (value !== 0 && (Math.abs(value) >= 1e5 || Math.abs(value) < 1e-3)) {
    const [mantissa, exponent] = value.toExponential(3).split("e");
    return `${Number(mantissa)} × 10${toSuperscript(Number(exponent))}`;
  }
  return String(Number(value.toPrecision(6)));
}

/** The units offered in the answer box. The correct one is always among them. */
export const chemistryUnitChoices = ["mol", "g", "kg", "cm³", "dm³", "m³", "mol dm⁻³", "g dm⁻³", "g mol⁻¹", "mol dm⁻³ s⁻¹", "cm³ s⁻¹", "s⁻¹", "s", "J", "kJ", "kJ mol⁻¹", "J K⁻¹ mol⁻¹", "J mol⁻¹", "K", "°C", "Pa", "kPa", "V", "C", "A", "%", "dm³ mol⁻¹", "mol⁻¹"];
/** Physics answers: grouped by quantity so related units sit together. Prefixed forms (mA, kΩ, MeV) are separate choices because the prefix is the point of many questions. */
export const physicsUnitChoices = [
  "m", "cm", "mm", "km", "µm", "nm", "m²", "cm²", "m³", "cm³",
  "s", "ms", "µs", "min", "h", "Hz", "kHz", "MHz",
  "m s⁻¹", "km h⁻¹", "m s⁻²", "rad s⁻¹", "°", "rad", "rev s⁻¹",
  "kg", "g", "kg m⁻³", "g cm⁻³", "N", "kN", "N kg⁻¹", "N m", "N m⁻¹", "N m⁻²", "Pa", "kPa", "N s", "kg m s⁻¹",
  "J", "kJ", "MJ", "mJ", "kW h", "W", "kW", "MW", "mW", "eV", "keV", "MeV", "J kg⁻¹", "J kg⁻¹ K⁻¹", "J K⁻¹", "W m⁻²", "W m⁻² K⁻⁴",
  "°C", "K", "mol", "mol⁻¹",
  "C", "mC", "µC", "A", "mA", "µA", "V", "mV", "kV", "Ω", "kΩ", "MΩ", "Ω m", "F", "mF", "µF", "nF", "pF", "T", "mT", "µT", "Wb", "H", "V m⁻¹", "N C⁻¹", "V s⁻¹",
  "Bq", "Gy", "Sv", "u", "pc", "ly", "AU", "%",
];
export const unitChoices = chemistryUnitChoices;
export function unitOptions(question: Pick<NumericQuestion, "unit" | "units"> & { id?: string }): string[] {
  const needed = [question.unit, ...(question.units ?? [])].filter((unit): unit is string => Boolean(unit));
  return [...new Set([...(isPhysicsId(question.id) ? physicsUnitChoices : chemistryUnitChoices), ...needed])];
}
const isPhysicsId = (id?: string) => Boolean(id?.startsWith("phy-"));
/** Chemistry ignores case and spacing in units. Physics keeps both: mΩ is not MΩ, mW is not MW, and "m s⁻¹" is not the millisecond "ms⁻¹". */
const normaliseUnit = (unit: string, physics: boolean) => (physics ? unit.trim().replace(/\s+/g, " ").replace(/[−–]/g, "-") : unit.replace(/\s+/g, "").toLowerCase());

export type NumericResult = { valueOk: boolean; unitOk: boolean; correct: boolean; score: number; notes: string[]; parsed: number | null };

export function checkNumeric(question: NumericQuestion, raw: string, unit: string): NumericResult {
  const parsed = parseNumber(raw);
  const tolerance = question.tolerance ?? 0.01;
  const valueOk = parsed !== null && (question.answer === 0 ? Math.abs(parsed) <= tolerance : Math.abs(parsed - question.answer) / Math.abs(question.answer) <= tolerance + 1e-9);
  const physics = isPhysicsId(question.id);
  const accepted = [question.unit, ...(question.units ?? [])].filter((item): item is string => Boolean(item)).map((item) => normaliseUnit(item, physics));
  const unitOk = accepted.length === 0 || accepted.includes(normaliseUnit(unit, physics));
  const notes: string[] = [];
  if (parsed === null) notes.push("That is not a number. Type digits only, for example 0.25 or 1.2e23.");
  else if (valueOk && !unitOk) notes.push(unit ? `The number is right but the unit is not ${unit}. The unit matters: an answer without the correct unit can lose the mark.` : "The number is right but you did not choose a unit. An answer without its unit can lose the mark.");
  if (valueOk && unitOk && question.sf) {
    const given = sigFigs(raw);
    if (given !== null && given !== question.sf && /[.eE]/.test(raw)) notes.push(`Marks tip: the data in this question is given to ${question.sf} significant figures, so your answer should have ${question.sf}. You gave ${given}.`);
  }
  const correct = valueOk && unitOk;
  const score = correct ? question.marks : valueOk ? Math.max(question.marks - 1, 0) : 0;
  return { valueOk, unitOk, correct, score, notes, parsed };
}

export function checkMcq(question: McqQuestion, chosen: number) { return chosen === question.answer; }

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const subscripts = "₀₁₂₃₄₅₆₇₈₉", superscripts = "⁰¹²³⁴⁵⁶⁷⁸⁹";
/** Lower case, with subscript and superscript digits and charges written as on a keyboard: Al₂(SO₄)₃ and Ba²⁺ become al2(so4)3 and ba2+. */
function plain(text: string): string {
  return text.toLowerCase().replace(/[₀-₉]/g, (c) => String(subscripts.indexOf(c))).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (c) => String(superscripts.indexOf(c)))
    .replace(/⁺/g, "+").replace(/⁻/g, "-").replace(/[−–—]/g, "-").replace(/\s+/g, " ");
}

/**
 * Does a written answer contain a mark-scheme keyword? Short plain words must stand alone ("ho" is not in "show", "red" is not in
 * "reduced", "air" is not in "pair"; a plural s is allowed), numbers must not sit inside longer numbers, and everything else
 * (formulae, longer words and stems such as "attract") matches as plain text. Formulae match however they were typed.
 */
export function mentions(written: string, keyword: string): boolean {
  const text = plain(written), word = plain(keyword).trim();
  if (!word) return false;
  let pattern = escapeRegex(word);
  if (/^[a-z]{1,4}$/.test(word)) pattern = `(?<![a-z])${pattern}(?:s|es)?(?![a-z])`;
  else {
    if (/^\d/.test(word)) pattern = `(?<![\\d.])${pattern}`;
    if (/\d$/.test(word)) pattern = `${pattern}(?!\\d)`;
  }
  return new RegExp(pattern, "u").test(text);
}

/** Which mark points a written answer probably earns, from keywords. The student confirms or changes every tick. */
export function suggestPoints(question: ShortQuestion, written: string): boolean[] {
  return question.points.map((point) => Boolean(point.any?.some((keyword) => mentions(written, keyword))));
}

/** The four options in a random order, the index of the right one after shuffling, and where each option came from (order[newPosition] = original index). */
export function shuffleMcq(question: McqQuestion, random: () => number = Math.random): { options: string[]; answer: number; order: number[] } {
  const order = question.options.map((_, index) => index);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  return { options: order.map((index) => question.options[index]), answer: order.indexOf(question.answer), order };
}

const ordinalIndex: Record<string, number> = { first: 0, second: 1, third: 2, fourth: 3, last: 3 };
/**
 * Explanations are written against the authored option order ("the first option reverses the order"). The student sees the options shuffled,
 * so "the first option" becomes the letter that option now has: "option C". Text with no such phrase is returned unchanged.
 */
export function relabelOptions(text: string, order: readonly number[]): string {
  return text.replace(/\b(?:the\s+)?(first|second|third|fourth|last)\s+(option|answer|choice)\b/gi, (match, ordinal: string, noun: string) => {
    const position = order.indexOf(ordinalIndex[ordinal.toLowerCase()]);
    if (position < 0) return match;
    const word = /[A-Z]/.test(match[0]) ? noun[0].toUpperCase() + noun.slice(1).toLowerCase() : noun.toLowerCase();
    return `${word} ${"ABCD"[position]}`;
  });
}

export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [copy[i], copy[j]] = [copy[j], copy[i]]; }
  return copy;
}
