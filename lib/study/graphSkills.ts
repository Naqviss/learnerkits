import { formatValue } from "@/lib/content/check";
import type { NumericQuestion } from "@/lib/content/types";
import type { SkillSubject } from "./commandWords";
import { choose, hashSeed, makeRng, randomInt, seededShuffle, type Rng } from "./skillsRandom";

// Graph skills: practice tasks drawn from generated data. Every task is made from a seed, so the same seed always gives the same
// graphs (a student can retry a set) and a new seed gives a new set. Each answer key is worked out from the same numbers that are
// drawn, and tests/graph-skills.test.ts reads the keys back off the plotted data to prove it. Pure: no React, no DOM.

export type GraphSkill = "read" | "gradient" | "area" | "shape" | "bestFit" | "anomaly" | "unit";
export const graphSkills: GraphSkill[] = ["read", "gradient", "area", "shape", "bestFit", "anomaly", "unit"];
export const skillLabels: Record<GraphSkill, string> = {
  read: "Read a value", gradient: "Find a gradient", area: "Find an area", shape: "Identify the shape", bestFit: "Line of best fit", anomaly: "Spot the anomaly", unit: "Unit of a gradient or area",
};

export type Point = { x: number; y: number };
export type Axis = { label: string; unit: string; min: number; max: number; major: number; minor: number };
/** `line`: joined with straight segments (dense samples make a smooth curve). `points`: separate plotted points. */
export type Series = { points: Point[]; style: "line" | "points"; name?: string };
export type Overlay =
  | { kind: "segment"; from: Point; to: Point }
  | { kind: "tangent"; from: Point; to: Point; at: Point }
  | { kind: "chord"; from: Point; to: Point }
  | { kind: "shade"; points: Point[] }
  | { kind: "guide"; axis: "x" | "y"; at: number; label?: string }
  | { kind: "candidate"; name: string; from: Point; to: Point; labelAt: Point }
  | { kind: "tag"; at: Point; text: string };
export type Figure = {
  x: Axis; y: Axis; series: Series[]; overlays: Overlay[];
  /** Label the points of the first series A, B, C... (used to point at one point). */
  letters?: boolean;
  /** One plain sentence for the picture's text alternative. */
  caption: string;
};

export type NumericAnswer = { type: "numeric"; question: NumericQuestion; /** The units offered in the answer box. */ menu: string[]; low: number; high: number };
export type ChoiceAnswer = { type: "choice"; options: string[]; answer: number; why: string };

export type TaskKind =
  | "speed-gradient" | "speed-area" | "distance-gradient" | "distance-shape" | "spring-k" | "spring-work" | "resistor-r" | "iv-identify" | "lamp-resistance"
  | "halflife" | "halflife-background" | "cooling-rate" | "pv-shape" | "pv-work" | "phy-bestfit" | "phy-anomaly" | "phy-unit-gradient" | "phy-unit-area"
  | "rate-read" | "rate-tangent" | "rate-mean" | "rate-compare" | "gasrate-area" | "halflife-concentration" | "initial-rate"
  | "titration-equivalence" | "titration-concentration" | "titration-pka" | "solubility-read" | "solubility-crystals" | "chem-bestfit" | "chem-anomaly" | "chem-unit-gradient" | "chem-unit-area";

export type GraphTask = {
  id: string;
  kind: TaskKind;
  seed: number;
  subject: SkillSubject;
  skill: GraphSkill;
  /** Beyond the usual school level (A level material): left out of sets for school courses. */
  advanced: boolean;
  title: string;
  context: string;
  prompt: string;
  figure: Figure;
  answer: NumericAnswer | ChoiceAnswer;
  /** The numbers the key was built from (read-offs, windows, constants), so a test can re-derive it from the data. */
  facts: Record<string, number>;
};
type TaskBody = Omit<GraphTask, "id" | "kind" | "seed" | "subject" | "skill" | "advanced">;

// ----- Numbers -----

export const clean = (value: number) => Number(value.toPrecision(12));
const show = (value: number) => formatValue(Number(value.toPrecision(4)));
const sig3 = (value: number) => formatValue(Number(value.toPrecision(3)));
const lower = (label: string) => (label === "pH" ? label : label.charAt(0).toLowerCase() + label.slice(1));

export function interpolate(points: Point[], x: number): number {
  if (x <= points[0].x) return points[0].y;
  for (let i = 1; i < points.length; i++) {
    if (x <= points[i].x) { const a = points[i - 1], b = points[i]; return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x); }
  }
  return points[points.length - 1].y;
}
/** Area between the curve and the x axis from x0 to x1 (trapezium rule, exact for straight segments). */
export function areaUnder(points: Point[], x0: number, x1: number): number {
  const inside = points.filter((p) => p.x > x0 && p.x < x1);
  const run: Point[] = [{ x: x0, y: interpolate(points, x0) }, ...inside, { x: x1, y: interpolate(points, x1) }];
  let sum = 0;
  for (let i = 1; i < run.length; i++) sum += 0.5 * (run[i].y + run[i - 1].y) * (run[i].x - run[i - 1].x);
  return sum;
}
export const slopeBetween = (points: Point[], x0: number, x1: number) => (interpolate(points, x1) - interpolate(points, x0)) / (x1 - x0);
/** Gradient at x from the neighbouring samples (central difference). Needs a densely sampled curve. */
export function slopeAt(points: Point[], x: number): number {
  let i = points.findIndex((p) => p.x >= x);
  if (i < 0) i = points.length - 1;
  const lo = Math.max(0, i - 1), hi = Math.min(points.length - 1, i + 1);
  return (points[hi].y - points[lo].y) / (points[hi].x - points[lo].x);
}
/** The first x at which the curve passes through y. */
export function firstXAt(points: Point[], y: number): number | null {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    if ((a.y - y) * (b.y - y) <= 0 && a.y !== b.y) return a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y);
  }
  return null;
}
export function fitLine(points: Point[]): { slope: number; intercept: number } {
  const n = points.length, mx = points.reduce((s, p) => s + p.x, 0) / n, my = points.reduce((s, p) => s + p.y, 0) / n;
  const sxx = points.reduce((s, p) => s + (p.x - mx) ** 2, 0), sxy = points.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0);
  const slope = sxy / sxx;
  return { slope, intercept: my - slope * mx };
}
export const sumSquares = (points: Point[], line: { slope: number; intercept: number }) => points.reduce((s, p) => s + (p.y - (line.slope * p.x + line.intercept)) ** 2, 0);

// ----- Units -----

const supers = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const toSuper = (n: number) => `${n < 0 ? "⁻" : ""}${String(Math.abs(n)).split("").map((digit) => supers[Number(digit)]).join("")}`;
/** "mol dm⁻³ s⁻¹" as symbol to power: mol 1, dm −3, s −1. */
export function parseUnit(unit: string): Map<string, number> {
  const parts = new Map<string, number>();
  for (const token of unit.trim().split(/\s+/).filter(Boolean)) {
    const found = /^(.*?)(⁻?[⁰¹²³⁴⁵⁶⁷⁸⁹]+)?$/u.exec(token) as RegExpExecArray;
    const symbol = found[1], power = found[2] ? (found[2].startsWith("⁻") ? -1 : 1) * Number([...found[2].replace("⁻", "")].map((char) => supers.indexOf(char)).join("")) : 1;
    parts.set(symbol, (parts.get(symbol) ?? 0) + power);
  }
  return parts;
}
export function formatUnit(parts: Map<string, number>): string {
  const entries = [...parts].filter(([, power]) => power !== 0);
  const text = (list: [string, number][]) => list.map(([symbol, power]) => (power === 1 ? symbol : `${symbol}${toSuper(power)}`));
  return [...text(entries.filter(([, power]) => power > 0)), ...text(entries.filter(([, power]) => power < 0))].join(" ");
}
function combine(a: string, b: string, sign: 1 | -1): string {
  const parts = parseUnit(a);
  for (const [symbol, power] of parseUnit(b)) parts.set(symbol, (parts.get(symbol) ?? 0) + sign * power);
  return formatUnit(parts);
}
export const divideUnits = (a: string, b: string) => combine(a, b, -1);
export const multiplyUnits = (a: string, b: string) => combine(a, b, 1);
const unique = <T>(items: T[]) => [...new Set(items)];

// ----- Axes and curves -----

const ladder = [0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000];
function minorFor(step: number) {
  const mantissa = Math.round(step / 10 ** Math.floor(Math.log10(step)));
  return clean(step / (mantissa === 2 ? 4 : 5));
}
/** An axis from 0 up to a tidy maximum above `top`, with grid lines every `major` and finer lines every `minor`. */
export function axisFor(label: string, unit: string, top: number, headroom = 1.04, divisions = 8): Axis {
  const target = top * headroom;
  const step = ladder.find((candidate) => target / candidate <= divisions) ?? ladder[ladder.length - 1];
  return { label, unit, min: 0, max: clean(Math.ceil(target / step - 1e-9) * step), major: step, minor: minorFor(step) };
}
export const axisTitle = (axis: Axis) => (axis.unit ? `${axis.label} / ${axis.unit}` : axis.label);

/**
 * Two points on a tangent drawn through `at` with gradient `slope`, as far apart as the plot allows (so the student can read a
 * long section of it), with x on the minor grid where that still leaves a long line. Both ends stay inside the axes.
 */
function tangentSpan(at: Point, slope: number, x: Axis, y: Axis, share = 0.94): { from: Point; to: Point } {
  const reach = (dir: 1 | -1) => {
    const toEdgeX = dir === 1 ? x.max - at.x : at.x - x.min;
    const toEdgeY = slope === 0 ? Infinity : (dir * slope > 0 ? y.max - at.y : at.y - y.min) / Math.abs(slope);
    return Math.max(0, share * Math.min(toEdgeX, toEdgeY));
  };
  const left = at.x - reach(-1), right = at.x + reach(1);
  const snappedLeft = Math.ceil(left / x.minor - 1e-9) * x.minor, snappedRight = Math.floor(right / x.minor + 1e-9) * x.minor;
  const xFrom = at.x - snappedLeft >= x.minor || left === at.x ? snappedLeft : left, xTo = snappedRight - at.x >= x.minor ? snappedRight : right;
  const end = (xe: number): Point => ({ x: clean(xe), y: clean(at.y + slope * (xe - at.x)) });
  return { from: end(left === at.x ? at.x : xFrom), to: end(xTo) };
}
const sample = (f: (x: number) => number, from: number, to: number, count: number): Point[] =>
  Array.from({ length: count + 1 }, (_, i) => { const x = clean(from + ((to - from) * i) / count); return { x, y: clean(f(x)) }; });
const line = (...pairs: [number, number][]): Point[] => pairs.map(([x, y]) => ({ x, y }));
const mark = (x: number, y: number): Point => ({ x, y });

function figure(x: Axis, y: Axis, series: Series[], overlays: Overlay[] = [], extra: Partial<Figure> = {}): Figure {
  return { x, y, series, overlays, caption: `Graph of ${lower(y.label)} against ${lower(x.label)}.`, ...extra };
}

function numericAnswer(id: string, prompt: string, rng: Rng, o: { answer: number; unit?: string; units?: string[]; tolerance: number; working: string[]; why: string; menu?: string[] }): NumericAnswer {
  const question: NumericQuestion = { id, type: "numeric", q: prompt, marks: o.unit ? 2 : 1, difficulty: 2, why: o.why, answer: o.answer, tolerance: o.tolerance, working: o.working, ...(o.unit ? { unit: o.unit } : {}), ...(o.units ? { units: o.units } : {}) };
  const menu = o.unit ? seededShuffle(unique([o.unit, ...(o.units ?? []), ...(o.menu ?? [])]).slice(0, 6), rng) : [];
  return { type: "numeric", question, menu, low: o.answer * (1 - o.tolerance), high: o.answer * (1 + o.tolerance) };
}
/** The answer's unit with three believable wrong ones, built from the axes by unit algebra: the other operation, the inverse, one axis alone. */
function unitMenu(key: string, x: string, y: string, operation: "gradient" | "area"): string[] {
  const wrong = operation === "gradient" ? [multiplyUnits(y, x), divideUnits(x, y), y, x, divideUnits(y, combineTwice(x))] : [divideUnits(y, x), divideUnits(x, y), y, x, multiplyUnits(y, combineTwice(x))];
  return unique([key, ...wrong].filter((unit) => unit !== ""));
}
const combineTwice = (unit: string) => multiplyUnits(unit, unit);
function choiceAnswer(rng: Rng, correct: string, wrong: string[], why: string): ChoiceAnswer {
  const options = seededShuffle([correct, ...wrong], rng);
  return { type: "choice", options, answer: options.indexOf(correct), why };
}

// ----- Physics scenes -----

const vehicles = ["car", "cyclist", "train", "lorry"];

type SpeedScene = { t1: number; hold: number; t3: number; v: number; total: number; thing: string };
const speedScene = (rng: Rng): SpeedScene => {
  const t1 = randomInt(rng, 4, 8), hold = randomInt(rng, 4, 10), t3 = randomInt(rng, 3, 6), v = randomInt(rng, 6, 20);
  return { t1, hold, t3, v, total: t1 + hold + t3, thing: choose(rng, vehicles) };
};
const speedFigure = (s: SpeedScene, overlays: Overlay[]) =>
  figure(axisFor("Time", "s", s.total), axisFor("Speed", "m s⁻¹", s.v), [{ points: line([0, 0], [s.t1, s.v], [s.t1 + s.hold, s.v], [s.total, 0]), style: "line" }], overlays);
const speedContext = (s: SpeedScene) => `A ${s.thing} sets off from rest, travels at a steady speed, then slows to a stop. Its speed is recorded against time.`;

type DistanceScene = { dA: number; tA: number; tB: number; tC: number; total: number; thing: string };
const distanceScene = (rng: Rng): DistanceScene => {
  const dA = choose(rng, [24, 30, 36, 40, 48, 60]);
  const tAs = [4, 5, 6, 8, 10, 12].filter((t) => dA % t === 0), tCs = [4, 5, 6, 8, 10, 12, 15].filter((t) => dA % t === 0);
  const tA = choose(rng, tAs), tB = randomInt(rng, 4, 10), tC = choose(rng, tCs);
  return { dA, tA, tB, tC, total: tA + tB + tC, thing: choose(rng, ["cyclist", "walker", "runner"]) };
};
const distanceFigure = (s: DistanceScene, overlays: Overlay[]) =>
  figure(axisFor("Time", "s", s.total), axisFor("Distance from home", "m", s.dA), [{ points: line([0, 0], [s.tA, s.dA], [s.tA + s.tB, s.dA], [s.total, 0]), style: "line" }], overlays);

type SpringScene = { k: number; xp: number; points: Point[] };
const springScene = (rng: Rng): SpringScene => {
  const k = choose(rng, [0.2, 0.25, 0.4, 0.5, 0.8, 1, 1.5, 2]), xp = randomInt(rng, 6, 10);
  const points = [...Array.from({ length: xp + 1 }, (_, x) => mark(x, clean(k * x))), ...Array.from({ length: 6 }, (_, j) => { const d = 0.5 * (j + 1); return mark(xp + d, clean(k * xp + k * d - 0.15 * k * d * d)); })];
  return { k, xp, points };
};
const springFigure = (s: SpringScene, overlays: Overlay[]) => figure(axisFor("Extension", "cm", s.xp + 3), axisFor("Force", "N", s.points[s.points.length - 1].y), [{ points: s.points, style: "line" }], overlays);

const lampCurrent = (i12: number) => (v: number) => i12 * (v / 12) ** 0.6;

type Unit = { name: string; time: string; rate: string; halfLives: number[] };
const countUnits: Unit[] = [
  { name: "seconds", time: "s", rate: "counts s⁻¹", halfLives: [5, 8, 10, 12, 15, 20, 30] },
  { name: "minutes", time: "min", rate: "counts min⁻¹", halfLives: [2, 3, 4, 5, 6, 8, 10] },
  { name: "hours", time: "h", rate: "counts h⁻¹", halfLives: [2, 3, 4, 5, 6, 8] },
];
const timeMenu = (unit: string) => unique([unit, "s", "min", "h", "days"]);

// ----- Scatter scenes (best fit, anomaly) -----

type ScatterScene = { subject: SkillSubject; context: string; x: { label: string; unit: string; values: number[] }; y: { label: string; unit: string }; slope: number };
const range = (start: number, step: number, count: number) => Array.from({ length: count }, (_, i) => clean(start + step * i));
const scatterScenes: Record<SkillSubject, ScatterScene[]> = {
  physics: [
    { subject: "physics", context: "A student hangs masses from a spring and measures how far it stretches. The spring stays within its limit of proportionality.", x: { label: "Load", unit: "N", values: range(1, 1, 8) }, y: { label: "Extension", unit: "cm" }, slope: 1.5 },
    { subject: "physics", context: "A student measures the resistance of different lengths of the same wire.", x: { label: "Length of wire", unit: "cm", values: range(10, 10, 8) }, y: { label: "Resistance", unit: "Ω" }, slope: 0.25 },
    { subject: "physics", context: "A student times a pendulum of different lengths and calculates T² for each (T is the time for one swing).", x: { label: "Length of pendulum", unit: "m", values: range(0.2, 0.2, 8) }, y: { label: "T²", unit: "s²" }, slope: 4.02 },
  ],
  chemistry: [
    { subject: "chemistry", context: "A student reacts different masses of magnesium ribbon with excess dilute hydrochloric acid and collects the hydrogen at room temperature and pressure.", x: { label: "Mass of magnesium", unit: "g", values: range(0.02, 0.02, 8) }, y: { label: "Volume of hydrogen", unit: "cm³" }, slope: 988 },
    { subject: "chemistry", context: "A student adds different volumes of dilute acid to the same alkali in a polystyrene cup. The acid is the limiting reagent each time.", x: { label: "Volume of acid added", unit: "cm³", values: range(2, 2, 8) }, y: { label: "Temperature rise", unit: "°C" }, slope: 0.7 },
    { subject: "chemistry", context: "A student measures the absorbance of copper(II) sulfate solutions of different concentrations in a colorimeter.", x: { label: "Concentration", unit: "mol dm⁻³", values: range(0.02, 0.02, 8) }, y: { label: "Absorbance", unit: "" }, slope: 3.1 },
  ],
};
/** Noisy readings on a straight line through the origin, rounded to three significant figures as a student would record them. */
function scatterData(rng: Rng, scene: ScatterScene, noise: number): Point[] {
  const top = scene.slope * scene.x.values[scene.x.values.length - 1];
  return scene.x.values.map((x) => ({ x, y: Number((scene.slope * x + (2 * rng() - 1) * noise * top).toPrecision(3)) }));
}
const letter = (index: number) => "ABCDEFGH"[index];

// ----- Chemistry scenes -----

type RateScene = { vmax: number; k: number; xAxis: Axis; yAxis: Axis; points: Point[]; volume: (t: number) => number };
const rateScene = (rng: Rng): RateScene => {
  const vmax = choose(rng, [40, 48, 50, 60, 80]), k = choose(rng, [0.03, 0.04, 0.05, 0.06, 0.08]);
  const xAxis = axisFor("Time", "s", 3.2 / k, 1), yAxis = axisFor("Volume of gas", "cm³", vmax, 1.04);
  const volume = (t: number) => vmax * (1 - Math.exp(-k * t));
  return { vmax, k, xAxis, yAxis, volume, points: sample(volume, 0, xAxis.max, 240) };
};
const rateTimes = (axis: Axis) => (axis.max >= 60 ? [10, 20, 30, 40, 50, 60] : [5, 10, 15, 20, 25]).filter((t) => t <= 0.6 * axis.max);

function titrationPH(ca: number, va: number, cb: number, vb: number): number {
  const total = va + vb, excess = (ca * va - cb * vb) / total;
  if (Math.abs(excess) < 1e-12) return 7;
  return excess > 0 ? -Math.log10(excess) : 14 + Math.log10(-excess);
}
/** pH when vb cm³ of a strong base is added to va cm³ of a weak acid HA, from the charge balance [H⁺] + [Na⁺] = [A⁻] + [OH⁻]. */
function weakAcidPH(ca: number, va: number, cb: number, vb: number, pKa: number): number {
  const total = va + vb, acid = (ca * va) / total, sodium = (cb * vb) / total, ka = 10 ** -pKa, kw = 1e-14;
  const balance = (h: number) => h + sodium - (acid * ka) / (ka + h) - kw / h;
  let low = -14, high = 0;
  for (let i = 0; i < 80; i++) { const mid = (low + high) / 2; if (balance(10 ** mid) > 0) high = mid; else low = mid; }
  return -(low + high) / 2;
}
const titrationPoints = (volumes: number[], pH: (vb: number) => number): Point[] => unique(volumes.map(clean)).sort((a, b) => a - b).map((vb) => mark(vb, clean(Math.round(pH(vb) * 1e4) / 1e4)));
const titrationAxes = (ve: number): [Axis, Axis] => [axisFor("Volume of sodium hydroxide added", "cm³", ve + 10, 1), { label: "pH", unit: "", min: 0, max: 14, major: 2, minor: 0.5 }];

type SolubilityScene = { s0: number; a: number; b: number; xAxis: Axis; yAxis: Axis; points: Point[]; solubility: (t: number) => number };
const solubilityScene = (rng: Rng): SolubilityScene => {
  const s0 = choose(rng, [8, 12, 16, 20, 24, 30]), a = choose(rng, [0.2, 0.3, 0.4, 0.5]), b = choose(rng, [0.01, 0.02]);
  const solubility = (t: number) => s0 + a * t + b * t * t;
  const xAxis: Axis = { label: "Temperature", unit: "°C", min: 0, max: 100, major: 20, minor: 5 };
  return { s0, a, b, xAxis, yAxis: axisFor("Solubility", "g per 100 g water", solubility(100), 1.02), solubility, points: sample(solubility, 0, 100, 100) };
};

// ----- Unit tasks -----

type UnitScene = { title: string; x: { label: string; unit: string; top: number }; y: { label: string; unit: string; top: number }; shape: "line" | "decay" | "rise"; gradient?: string; area?: string; gradientNote?: string; areaNote?: string };
const unitScenes: Record<SkillSubject, UnitScene[]> = {
  physics: [
    { title: "speed against time", x: { label: "Time", unit: "s", top: 10 }, y: { label: "Speed", unit: "m s⁻¹", top: 20 }, shape: "line", gradient: "the acceleration", area: "the distance travelled" },
    { title: "distance against time", x: { label: "Time", unit: "s", top: 10 }, y: { label: "Distance", unit: "m", top: 40 }, shape: "line", gradient: "the speed" },
    { title: "force against extension", x: { label: "Extension", unit: "cm", top: 10 }, y: { label: "Force", unit: "N", top: 5 }, shape: "line", gradient: "the spring constant", area: "the work done in stretching the spring", areaNote: "100 N cm is the same as 1 J." },
    { title: "force against extension (extension in metres)", x: { label: "Extension", unit: "m", top: 0.1 }, y: { label: "Force", unit: "N", top: 5 }, shape: "line", gradient: "the spring constant", area: "the work done in stretching the spring", areaNote: "1 N m is the same as 1 J." },
    { title: "potential difference against current", x: { label: "Current", unit: "A", top: 0.6 }, y: { label: "Potential difference", unit: "V", top: 12 }, shape: "line", gradient: "the resistance", gradientNote: "1 V A⁻¹ is called 1 ohm, Ω." },
    { title: "count rate against time", x: { label: "Time", unit: "s", top: 60 }, y: { label: "Count rate", unit: "counts s⁻¹", top: 800 }, shape: "decay", area: "the total number of counts" },
    { title: "pressure against volume", x: { label: "Volume", unit: "dm³", top: 12 }, y: { label: "Pressure", unit: "kPa", top: 200 }, shape: "decay", area: "the work done by the gas", areaNote: "1 kPa dm³ is the same as 1 J." },
    { title: "temperature against time", x: { label: "Time", unit: "min", top: 30 }, y: { label: "Temperature", unit: "°C", top: 80 }, shape: "decay", gradient: "the rate of cooling" },
    { title: "current against time", x: { label: "Time", unit: "s", top: 60 }, y: { label: "Current", unit: "A", top: 2 }, shape: "line", area: "the charge that has flowed", areaNote: "1 A s is the same as 1 C." },
  ],
  chemistry: [
    { title: "volume of gas against time", x: { label: "Time", unit: "s", top: 60 }, y: { label: "Volume of gas", unit: "cm³", top: 50 }, shape: "rise", gradient: "the rate of reaction" },
    { title: "concentration against time", x: { label: "Time", unit: "s", top: 120 }, y: { label: "Concentration", unit: "mol dm⁻³", top: 1 }, shape: "decay", gradient: "the rate of reaction" },
    { title: "mass lost against time", x: { label: "Time", unit: "s", top: 300 }, y: { label: "Mass lost", unit: "g", top: 2 }, shape: "rise", gradient: "the rate of reaction" },
    { title: "energy released against amount burned", x: { label: "Amount of fuel burned", unit: "mol", top: 0.05 }, y: { label: "Energy released", unit: "kJ", top: 70 }, shape: "line", gradient: "the energy released per mole" },
    { title: "volume of gas against amount of gas", x: { label: "Amount of gas", unit: "mol", top: 0.05 }, y: { label: "Volume", unit: "dm³", top: 1.2 }, shape: "line", gradient: "the molar gas volume" },
    { title: "rate of reaction against time", x: { label: "Time", unit: "s", top: 60 }, y: { label: "Rate of reaction", unit: "mol dm⁻³ s⁻¹", top: 0.02 }, shape: "decay", area: "the change in concentration" },
    { title: "rate of gas production against time", x: { label: "Time", unit: "s", top: 60 }, y: { label: "Rate of gas production", unit: "cm³ s⁻¹", top: 5 }, shape: "decay", area: "the volume of gas made" },
    { title: "rate of mass loss against time", x: { label: "Time", unit: "s", top: 200 }, y: { label: "Rate of mass loss", unit: "g s⁻¹", top: 0.04 }, shape: "decay", area: "the total mass lost" },
    { title: "current against time in an electrolysis cell", x: { label: "Time", unit: "s", top: 600 }, y: { label: "Current", unit: "A", top: 0.5 }, shape: "line", area: "the charge passed through the cell", areaNote: "1 A s is the same as 1 C." },
  ],
};
function unitFigure(scene: UnitScene): Figure {
  const x = axisFor(scene.x.label, scene.x.unit, scene.x.top, 1), y = axisFor(scene.y.label, scene.y.unit, scene.y.top, 1.04);
  const f = scene.shape === "line" ? (t: number) => (scene.y.top * 0.9 * t) / x.max : scene.shape === "decay" ? (t: number) => scene.y.top * 0.95 * Math.exp((-3 * t) / x.max) : (t: number) => scene.y.top * 0.95 * (1 - Math.exp((-3 * t) / x.max));
  return figure(x, y, [{ points: sample(f, 0, x.max, 60), style: "line" }]);
}

// ----- The task catalogue -----

type Def = { kind: TaskKind; subject: SkillSubject; skill: GraphSkill; advanced: boolean; name: string; make: (rng: Rng, id: string) => TaskBody };
const def = (kind: TaskKind, subject: SkillSubject, skill: GraphSkill, name: string, make: Def["make"], advanced = false): Def => ({ kind, subject, skill, advanced, name, make });

const defs: Def[] = [
  // ----- Physics -----
  def("speed-gradient", "physics", "gradient", "Acceleration from a speed–time graph", (rng, id) => {
    const s = speedScene(rng), up = rng() < 0.5;
    const from = up ? mark(0, 0) : mark(s.t1 + s.hold, s.v), to = up ? mark(s.t1, s.v) : mark(s.total, 0);
    const key = up ? s.v / s.t1 : s.v / s.t3;
    const prompt = up ? `Find the acceleration of the ${s.thing} during the first ${s.t1} s.` : `Find the size of the deceleration of the ${s.thing} between ${s.t1 + s.hold} s and ${s.total} s.`;
    const working = up
      ? ["Acceleration is the gradient of a speed–time graph.", `Take two points on the straight part: (0 s, 0 m s⁻¹) and (${s.t1} s, ${s.v} m s⁻¹).`, `Acceleration = change in speed ÷ change in time = ${s.v} ÷ ${s.t1}`, `= ${show(key)} m s⁻²`]
      : ["Deceleration is the size of a negative acceleration, so use the gradient of the falling line.", `Take two points on the falling part: (${s.t1 + s.hold} s, ${s.v} m s⁻¹) and (${s.total} s, 0 m s⁻¹).`, `Gradient = (0 − ${s.v}) ÷ ${s.t3} = −${show(key)} m s⁻²`, `The minus sign shows that the ${s.thing} is slowing down, so the deceleration is ${show(key)} m s⁻².`];
    return { title: "Speed–time graph: acceleration", context: speedContext(s), prompt, figure: speedFigure(s, [{ kind: "segment", from, to }]),
      answer: numericAnswer(id, prompt, rng, { answer: key, unit: "m s⁻²", tolerance: 0.03, menu: unitMenu("m s⁻²", "s", "m s⁻¹", "gradient"), working, why: "The gradient of a speed–time graph is the acceleration, in m s⁻², because it is the change in speed (m s⁻¹) divided by the change in time (s)." }),
      facts: { x0: from.x, y0: from.y, x1: to.x, y1: to.y } };
  }),
  def("speed-area", "physics", "area", "Distance from a speed–time graph", (rng, id) => {
    const s = speedScene(rng), tri1 = 0.5 * s.t1 * s.v, rect = s.hold * s.v, tri2 = 0.5 * s.t3 * s.v;
    const scope = choose(rng, ["whole", "first", "last"] as const);
    const x0 = scope === "last" ? s.t1 : 0, x1 = scope === "first" ? s.t1 + s.hold : s.total;
    const key = scope === "whole" ? tri1 + rect + tri2 : scope === "first" ? tri1 + rect : rect + tri2;
    const shade = scope === "whole" ? line([0, 0], [s.t1, s.v], [s.t1 + s.hold, s.v], [s.total, 0]) : scope === "first" ? line([0, 0], [s.t1, s.v], [s.t1 + s.hold, s.v], [s.t1 + s.hold, 0]) : line([s.t1, 0], [s.t1, s.v], [s.t1 + s.hold, s.v], [s.total, 0]);
    const where = scope === "whole" ? "in the whole journey" : scope === "first" ? `in the first ${s.t1 + s.hold} s` : `between ${s.t1} s and ${s.total} s`;
    const prompt = `Find the distance travelled by the ${s.thing} ${where}.`;
    const parts = [
      ...(scope !== "last" ? [`Triangle, 0 to ${s.t1} s: ½ × ${s.t1} × ${s.v} = ${show(tri1)} m`] : []),
      `Rectangle, ${s.t1} to ${s.t1 + s.hold} s: ${s.hold} × ${s.v} = ${show(rect)} m`,
      ...(scope !== "first" ? [`Triangle, ${s.t1 + s.hold} to ${s.total} s: ½ × ${s.t3} × ${s.v} = ${show(tri2)} m`] : []),
    ];
    return { title: "Speed–time graph: distance", context: speedContext(s), prompt, figure: speedFigure(s, [{ kind: "shade", points: shade }]),
      answer: numericAnswer(id, prompt, rng, { answer: key, unit: "m", tolerance: 0.03, menu: unitMenu("m", "s", "m s⁻¹", "area"), working: ["The distance travelled is the area under a speed–time graph.", "Split the shaded area into triangles and a rectangle.", ...parts, `Total = ${show(key)} m`], why: "The area under a speed–time graph is the distance travelled: speed (m s⁻¹) × time (s) leaves metres." }),
      facts: { x0, x1 } };
  }),
  def("distance-gradient", "physics", "gradient", "Speed from a distance–time graph", (rng, id) => {
    const s = distanceScene(rng), out = rng() < 0.5;
    const from = out ? mark(0, 0) : mark(s.tA + s.tB, s.dA), to = out ? mark(s.tA, s.dA) : mark(s.total, 0), key = out ? s.dA / s.tA : s.dA / s.tC;
    const prompt = out ? `Find the speed of the ${s.thing} during the first ${s.tA} s.` : `Find the speed of the ${s.thing} on the way back, between ${s.tA + s.tB} s and ${s.total} s. Give the speed, so ignore the direction.`;
    const working = out
      ? ["The speed is the gradient of a distance–time graph.", `Take two points on the first straight part: (0 s, 0 m) and (${s.tA} s, ${s.dA} m).`, `Speed = change in distance ÷ change in time = ${s.dA} ÷ ${s.tA}`, `= ${show(key)} m s⁻¹`]
      : ["The speed is the size of the gradient of the falling line.", `Take two points: (${s.tA + s.tB} s, ${s.dA} m) and (${s.total} s, 0 m).`, `Gradient = (0 − ${s.dA}) ÷ ${s.tC} = −${show(key)} m s⁻¹`, `The minus sign shows that the ${s.thing} is heading back towards home. The speed is ${show(key)} m s⁻¹.`];
    return { title: "Distance–time graph: speed", context: `A ${s.thing} goes out along a straight road, stops, then returns home. The distance from home is recorded against time.`, prompt, figure: distanceFigure(s, [{ kind: "segment", from, to }]),
      answer: numericAnswer(id, prompt, rng, { answer: key, unit: "m s⁻¹", tolerance: 0.03, menu: unitMenu("m s⁻¹", "s", "m", "gradient"), working, why: "The gradient of a distance–time graph is the speed, in m s⁻¹. A steeper line means a greater speed." }),
      facts: { x0: from.x, y0: from.y, x1: to.x, y1: to.y } };
  }),
  def("distance-shape", "physics", "shape", "Describe motion from a distance–time graph", (rng) => {
    const s = distanceScene(rng), part = choose(rng, ["out", "rest", "back"] as const);
    const window = part === "out" ? [0, s.tA] : part === "rest" ? [s.tA, s.tA + s.tB] : [s.tA + s.tB, s.total];
    const prompt = `What is the ${s.thing} doing between ${window[0]} s and ${window[1]} s?`;
    const options = { still: "Stationary", out: "Moving away at a steady speed", back: "Returning at a steady speed", acc: "Accelerating away" };
    const right = part === "rest" ? options.still : part === "out" ? options.out : options.back;
    const why = part === "rest" ? "The line is horizontal: the distance is not changing, so the speed is zero and the object is stationary." : part === "out" ? "The line slopes upwards and is straight: the distance increases by equal amounts each second, so the speed is steady. A curve getting steeper would show acceleration." : "The line slopes downwards and is straight: the distance from home decreases at a steady rate, so the object is returning at a steady speed.";
    return { title: "Distance–time graph: shape", context: `A ${s.thing} goes out along a straight road, stops, then returns home.`, prompt, figure: distanceFigure(s, [{ kind: "segment", from: mark(window[0], interpolateLine(s, window[0])), to: mark(window[1], interpolateLine(s, window[1])) }]),
      answer: choiceAnswer(rng, right, Object.values(options).filter((option) => option !== right), why), facts: { x0: window[0], x1: window[1] } };
  }),
  def("spring-k", "physics", "gradient", "Spring constant from a force–extension graph", (rng, id) => {
    const s = springScene(rng), force = s.k * s.xp, key = s.k * 100;
    const prompt = `The spring obeys Hooke's law up to ${s.xp} cm. Find the spring constant k of the spring, in N m⁻¹.`;
    return { title: "Force–extension graph: spring constant", context: "A student stretches a spring with increasing forces and measures its extension.", prompt, figure: springFigure(s, [{ kind: "segment", from: mark(0, 0), to: mark(s.xp, force) }]),
      answer: numericAnswer(id, prompt, rng, { answer: key, unit: "N m⁻¹", tolerance: 0.03, menu: ["N m⁻¹", "N cm⁻¹", "N m", "N cm"], working: ["The spring constant is the gradient of the straight part of the graph: k = F ÷ x.", `Take a point at the end of the straight part: x = ${s.xp} cm and F = ${show(force)} N.`, `Gradient = ${show(force)} ÷ ${s.xp} = ${show(s.k)} N cm⁻¹`, `Convert: 1 N cm⁻¹ = 100 N m⁻¹, so k = ${show(key)} N m⁻¹.`], why: "The extension is in centimetres, so the gradient comes out in N cm⁻¹ first. Multiply by 100 to change cm⁻¹ to m⁻¹." }),
      facts: { xp: s.xp, kPerCm: s.k } };
  }),
  def("spring-work", "physics", "area", "Work done from a force–extension graph", (rng, id) => {
    const s = springScene(rng), xw = randomInt(rng, 4, s.xp), force = s.k * xw, key = (0.5 * force * xw) / 100;
    const prompt = `Find the work done in stretching the spring from 0 to ${xw} cm. Give your answer in joules.`;
    return { title: "Force–extension graph: work done", context: "A student stretches a spring with increasing forces and measures its extension.", prompt, figure: springFigure(s, [{ kind: "shade", points: line([0, 0], [xw, force], [xw, 0]) }]),
      answer: numericAnswer(id, prompt, rng, { answer: key, unit: "J", units: ["N m"], tolerance: 0.04, menu: ["J", "N cm", "N", "N m⁻¹"], working: ["The work done is the area under the force–extension graph.", `The shaded area is a triangle: ½ × ${xw} cm × ${show(force)} N = ${show(0.5 * force * xw)} N cm`, `Convert to joules: ${xw} cm = ${show(xw / 100)} m, so work = ½ × ${show(force)} × ${show(xw / 100)} = ${show(key)} J`], why: "Work (J) = force (N) × distance (m), so the extension must be in metres. 100 N cm is the same as 1 J." }),
      facts: { xw, kPerCm: s.k } };
  }),
  def("resistor-r", "physics", "gradient", "Resistance from a current–voltage graph", (rng, id) => {
    const r = choose(rng, [10, 12, 15, 20, 24, 25, 30, 40, 50, 60]), iv = rng() < 0.5, i12 = 12 / r;
    const volts = range(0, 2, 7), pts = volts.map((v) => ({ v, i: clean(v / r) }));
    const vAxis = axisFor("Potential difference", "V", 12, 1), iAxis = axisFor("Current", "A", i12, 1.04);
    const fig = iv ? figure(vAxis, iAxis, [{ points: pts.map((p) => mark(p.v, p.i)), style: "line" }]) : figure(iAxis, vAxis, [{ points: pts.map((p) => mark(p.i, p.v)), style: "line" }]);
    const prompt = "Find the resistance of the resistor.";
    const working = iv
      ? ["Resistance = potential difference ÷ current at any point on the line.", `At the end of the line: V = 12 V and I = ${show(i12)} A.`, `R = 12 ÷ ${show(i12)} = ${show(r)} Ω`, "On this graph the gradient is I ÷ V = 1 ÷ R, so the gradient is not the resistance. R = 1 ÷ gradient."]
      : ["Potential difference is plotted against current, so the gradient is V ÷ I, which is the resistance.", `Use the end points: (0 A, 0 V) and (${show(i12)} A, 12 V).`, `Gradient = 12 ÷ ${show(i12)} = ${show(r)} Ω`];
    return { title: iv ? "Current–voltage graph: resistance" : "Voltage–current graph: resistance", context: "A student measures the current through a fixed resistor at different potential differences.", prompt, figure: fig,
      answer: numericAnswer(id, prompt, rng, { answer: r, unit: "Ω", units: ["V A⁻¹"], tolerance: 0.03, menu: ["Ω", "V", "A", "W"], working, why: iv ? "On a current–voltage graph the resistance is the reciprocal of the gradient, because R = V ÷ I." : "On a voltage–current graph the resistance is the gradient, because R = V ÷ I." }),
      facts: { r, ivOrientation: iv ? 1 : 0 } };
  }),
  def("iv-identify", "physics", "shape", "Which component made this current–voltage graph?", (rng) => {
    const type = choose(rng, ["resistor", "lamp", "diode", "thermistor"] as const);
    let x: Axis, y: Axis, points: Point[];
    if (type === "resistor") { const r = choose(rng, [10, 20, 30, 50]); x = axisFor("Potential difference", "V", 12, 1); y = axisFor("Current", "A", 12 / r, 1.04); points = sample((v) => v / r, 0, 12, 24); }
    else if (type === "lamp") { const i12 = choose(rng, [1, 1.5, 2]); x = axisFor("Potential difference", "V", 12, 1); y = axisFor("Current", "A", i12, 1.04); points = sample(lampCurrent(i12), 0, 12, 48); }
    else if (type === "diode") { x = axisFor("Potential difference", "V", 1, 1, 5); y = axisFor("Current", "mA", 40, 1.04); points = sample((v) => (40 * (Math.exp(v / 0.1) - 1)) / (Math.exp(10) - 1), 0, 1, 100); }
    else { const r0 = choose(rng, [40, 60]); x = axisFor("Potential difference", "V", 12, 1); y = axisFor("Current", "A", 12 / r0 + 144 / 400, 1.04); points = sample((v) => v / r0 + (v * v) / 400, 0, 12, 48); }
    const names = { resistor: "A fixed resistor", lamp: "A filament lamp", diode: "A diode", thermistor: "A thermistor (negative temperature coefficient)" };
    const why = {
      resistor: "A straight line through the origin means the current is directly proportional to the potential difference: the resistance is constant, so it is a fixed resistor.",
      lamp: "The line curves and gets less steep as the potential difference rises: the resistance increases because the filament gets hotter.",
      diode: "Almost no current flows until about 0.7 V, then the current rises very steeply: a diode conducts in the forward direction only above a threshold voltage.",
      thermistor: "The line curves and gets steeper as the potential difference rises: the current heats the thermistor, its resistance falls, and the current rises faster than the voltage.",
    }[type];
    return { title: "Current–voltage graph: which component?", context: "A student measures the current through an unknown component at different potential differences.", prompt: "Which component gave this graph?", figure: figure(x, y, [{ points, style: "line" }]),
      answer: choiceAnswer(rng, names[type], Object.values(names).filter((name) => name !== names[type]), why), facts: {} };
  }),
  def("lamp-resistance", "physics", "read", "Resistance of a filament lamp at one voltage", (rng, id) => {
    const i12 = choose(rng, [1, 1.5, 2]), v0 = choose(rng, [3, 4, 6, 8, 10]), current = lampCurrent(i12), i0 = current(v0), key = v0 / i0;
    const prompt = `Find the resistance of the lamp when the potential difference across it is ${v0} V.`;
    return { title: "Filament lamp: resistance at a point", context: "A student measures the current through a filament lamp at different potential differences.", prompt,
      figure: figure(axisFor("Potential difference", "V", 12, 1), axisFor("Current", "A", i12, 1.04), [{ points: sample(current, 0, 12, 48), style: "line" }], [{ kind: "guide", axis: "x", at: v0 }]),
      answer: numericAnswer(id, prompt, rng, { answer: key, unit: "Ω", units: ["V A⁻¹"], tolerance: 0.05, menu: ["Ω", "V", "A", "W"], working: [`Read the current at ${v0} V from the curve: I ≈ ${sig3(i0)} A.`, `R = V ÷ I = ${v0} ÷ ${sig3(i0)} = ${show(key)} Ω`, "The line is curved, so the resistance changes. For a curve, use V ÷ I at the point you are asked about, not the gradient."], why: "Resistance is always V ÷ I at the point in question. The gradient of a curved current–voltage graph is not the resistance." }),
      facts: { v0, i12 } };
  }),
  def("halflife", "physics", "read", "Half-life from a count rate graph", (rng, id) => {
    const u = choose(rng, countUnits), t = choose(rng, u.halfLives), n0 = choose(rng, [480, 640, 800, 960, 1280]);
    const prompt = "Find the half-life of the source.";
    return { title: "Radioactive decay: half-life", context: "A student records the count rate from a radioactive source over time. There is no background radiation to correct for.", prompt,
      figure: figure(axisFor("Time", u.time, 4 * t, 1), axisFor("Count rate", u.rate, n0, 1.04), [{ points: sample((x) => n0 * 2 ** (-x / t), 0, 4 * t, 160), style: "line" }]),
      answer: numericAnswer(id, prompt, rng, { answer: t, unit: u.time, tolerance: 0.04, menu: timeMenu(u.time), working: [`The count rate at time 0 is ${n0} ${u.rate}.`, `Half of that is ${n0 / 2} ${u.rate}. The curve reaches ${n0 / 2} at ${t} ${u.time}.`, `Check: it reaches ${n0 / 4} at ${2 * t} ${u.time}, so each halving takes the same time.`, `Half-life = ${t} ${u.time}`], why: "The half-life is the time for the count rate to fall to half. It is the same for each halving, so check with a second one." }),
      facts: { n0, t } };
  }),
  def("halflife-background", "physics", "read", "Half-life with a background count", (rng, id) => {
    const u = choose(rng, countUnits), t = choose(rng, u.halfLives), a = choose(rng, [320, 400, 480, 640]), b = choose(rng, [60, 80, 100, 120]);
    const prompt = `The background count rate was measured separately and is ${b} ${u.rate}. Find the half-life of the source.`;
    return { title: "Radioactive decay: half-life with background", context: "A student records the total count rate from a radioactive source over time.", prompt,
      figure: figure(axisFor("Time", u.time, 4 * t, 1), axisFor("Total count rate", u.rate, a + b, 1.04), [{ points: sample((x) => b + a * 2 ** (-x / t), 0, 4 * t, 160), style: "line" }], [{ kind: "guide", axis: "y", at: b, label: "background" }]),
      answer: numericAnswer(id, prompt, rng, { answer: t, unit: u.time, tolerance: 0.04, menu: timeMenu(u.time), working: [`At time 0 the total is ${a + b} ${u.rate}. Subtract the background of ${b}: the source alone gives ${a} ${u.rate}.`, `Half of ${a} is ${a / 2}. Add the background back to find where to read the graph: ${a / 2} + ${b} = ${a / 2 + b} ${u.rate}.`, `The curve reaches ${a / 2 + b} at ${t} ${u.time}. Half-life = ${t} ${u.time}.`], why: "Subtract the background before looking for half. Finding half of the total reading gives the wrong time." }),
      facts: { a, b, t } };
  }),
  def("cooling-rate", "physics", "gradient", "Rate of cooling from a tangent", (rng, id) => {
    const theta0 = choose(rng, [80, 85, 90, 95]), k = choose(rng, [0.05, 0.06, 0.08, 0.1]), t0 = choose(rng, [5, 6, 8, 10]), room = 20;
    const temp = (t: number) => room + (theta0 - room) * Math.exp(-k * t), slope = -(theta0 - room) * k * Math.exp(-k * t0), y0 = temp(t0), key = Math.abs(slope);
    const xAxis = axisFor("Time", "min", 30, 1), yAxis = axisFor("Temperature", "°C", theta0, 1.04);
    const { from, to } = tangentSpan(mark(t0, clean(y0)), slope, xAxis, yAxis);
    const prompt = `A tangent has been drawn to the curve at ${t0} min. Use it to find the rate of cooling at ${t0} min.`;
    return { title: "Cooling curve: rate of cooling", context: `A beaker of hot water is left to cool in a room at ${room} °C. Its temperature is recorded every minute.`, prompt,
      figure: figure(xAxis, yAxis, [{ points: sample(temp, 0, 30, 240), style: "line" }], [{ kind: "tangent", from, to, at: mark(t0, clean(y0)) }]),
      answer: numericAnswer(id, prompt, rng, { answer: key, unit: "°C min⁻¹", tolerance: 0.1, menu: unitMenu("°C min⁻¹", "min", "°C", "gradient"), working: ["The rate of cooling at a point is the gradient of the tangent at that point.", `Read two points on the tangent: (${sig3(from.x)} min, ${sig3(from.y)} °C) and (${sig3(to.x)} min, ${sig3(to.y)} °C).`, `Gradient = (${sig3(to.y)} − ${sig3(from.y)}) ÷ (${sig3(to.x)} − ${sig3(from.x)}) ≈ −${show(key)} °C min⁻¹`, `The minus sign means the temperature is falling: the rate of cooling is about ${show(key)} °C min⁻¹. (Your reading of the line may differ slightly.)`], why: "Use a long section of the tangent so that small reading errors matter less. The gradient of a temperature–time graph is a rate, in °C per minute." }),
      facts: { t0, theta0, k, room } };
  }),
  def("pv-shape", "physics", "shape", "Pressure–volume relationship for a gas", (rng) => {
    const c = choose(rng, [120, 240, 360]), reciprocal = rng() < 0.5, volumes = [2, 2.5, 3, 4, 5, 6, 8, 10, 12];
    const fig = reciprocal
      ? figure(axisFor("1 ÷ V", "dm⁻³", 0.5, 1.04, 5), axisFor("Pressure", "kPa", c / 2, 1.04), [{ points: volumes.map((v) => mark(clean(1 / v), clean(c / v))).sort((a, b) => a.x - b.x), style: "line" }])
      : figure(axisFor("Volume", "dm³", 12, 1), axisFor("Pressure", "kPa", c / 2, 1.04), [{ points: sample((v) => c / v, 2, 12, 100), style: "line" }]);
    const correct = "The pressure is inversely proportional to the volume, so p × V is constant";
    return { title: reciprocal ? "Gas: pressure against 1 ÷ volume" : "Gas: pressure against volume", context: "A fixed mass of gas is compressed slowly, so its temperature stays constant. The pressure is measured at different volumes.", prompt: "Which statement describes the relationship between the pressure p and the volume V?", figure: fig,
      answer: choiceAnswer(rng, correct, ["The pressure is directly proportional to the volume", "The pressure falls by the same amount for each equal increase in volume", "The pressure does not depend on the volume"],
        reciprocal ? "A straight line through the origin for pressure against 1 ÷ V means p is directly proportional to 1 ÷ V, which is the same as saying p is inversely proportional to V. So p × V is constant." : "As the volume doubles the pressure halves, and the curve never touches either axis: this is the shape of an inverse proportion, so p × V is constant (Boyle's law)."),
      facts: { c, reciprocal: reciprocal ? 1 : 0 } };
  }),
  def("pv-work", "physics", "area", "Work done by an expanding gas", (rng, id) => {
    const v1 = choose(rng, [1, 2, 3]), v2 = v1 + randomInt(rng, 3, 6), p1 = choose(rng, [300, 400, 500]), p2 = p1 - choose(rng, [0, 100, 200]);
    const key = 0.5 * (p1 + p2) * (v2 - v1), prompt = `The gas expands from ${v1} dm³ to ${v2} dm³ as shown. Find the work done by the gas.`;
    return { title: "Pressure–volume graph: work done", context: "A gas expands, pushing a piston outwards. Its pressure and volume are recorded.", prompt,
      figure: figure(axisFor("Volume", "dm³", v2, 1.04), axisFor("Pressure", "kPa", p1, 1.04), [{ points: line([v1, p1], [v2, p2]), style: "line" }], [{ kind: "shade", points: line([v1, 0], [v1, p1], [v2, p2], [v2, 0]) }]),
      answer: numericAnswer(id, prompt, rng, { answer: key, unit: "J", units: ["kPa dm³"], tolerance: 0.03, menu: ["J", "kPa", "dm³", "kPa dm⁻³"], working: ["The work done by the gas is the area under the pressure–volume graph.", `The shaded area is a trapezium: ½ × (${p1} + ${p2}) × (${v2} − ${v1}) = ½ × ${p1 + p2} × ${v2 - v1}`, `= ${show(key)} kPa dm³`, "1 kPa dm³ = 1000 Pa × 0.001 m³ = 1 J, so the work done is " + show(key) + " J."], why: "Pressure × volume has the unit of energy. With pressure in kPa and volume in dm³ the area comes out directly in joules." }),
      facts: { v1, v2, p1, p2 } };
  }, true),
  def("phy-bestfit", "physics", "bestFit", "Choose the line of best fit (physics data)", (rng) => bestFitTask(rng, choose(rng, scatterScenes.physics), "Physics")),
  def("phy-anomaly", "physics", "anomaly", "Spot the anomalous result (physics data)", (rng) => anomalyTask(rng, choose(rng, scatterScenes.physics))),
  def("phy-unit-gradient", "physics", "unit", "Unit of a gradient (physics graphs)", (rng) => unitTask(rng, "physics", "gradient")),
  def("phy-unit-area", "physics", "unit", "Unit of an area (physics graphs)", (rng) => unitTask(rng, "physics", "area")),

  // ----- Chemistry -----
  def("rate-read", "chemistry", "read", "Read a volume from a rate graph", (rng, id) => {
    const s = rateScene(rng), t = choose(rng, rateTimes(s.xAxis)), key = s.volume(t), prompt = `What volume of gas had been collected after ${t} s?`;
    return { title: "Rate graph: reading a value", context: "A student collects the gas made when a metal carbonate reacts with excess dilute acid and records the volume every few seconds.", prompt,
      figure: figure(s.xAxis, s.yAxis, [{ points: s.points, style: "line" }], [{ kind: "guide", axis: "x", at: t }]),
      answer: numericAnswer(id, prompt, rng, { answer: key, unit: "cm³", tolerance: 0.04, menu: ["cm³", "cm³ s⁻¹", "s", "g"], working: [`Find ${t} s on the time axis and go up to the curve.`, "Go across to the volume axis and read the value, using the small grid lines.", `The curve is at about ${sig3(key)} cm³ when t = ${t} s.`], why: "Read from the curve, not from the nearest plotted point, and use the minor grid lines to read between the numbers." }),
      facts: { t } };
  }),
  def("rate-tangent", "chemistry", "gradient", "Rate of reaction at a point (tangent)", (rng, id) => {
    const s = rateScene(rng), t0 = choose(rng, rateTimes(s.xAxis)), slope = s.vmax * s.k * Math.exp(-s.k * t0), y0 = s.volume(t0);
    const { from, to } = tangentSpan(mark(t0, clean(y0)), slope, s.xAxis, s.yAxis), prompt = `A tangent has been drawn to the curve at ${t0} s. Use it to find the rate of reaction at ${t0} s.`;
    return { title: "Rate graph: rate at a point", context: "A student collects the gas made in a reaction and records the volume every few seconds.", prompt,
      figure: figure(s.xAxis, s.yAxis, [{ points: s.points, style: "line" }], [{ kind: "tangent", from, to, at: mark(t0, clean(y0)) }]),
      answer: numericAnswer(id, prompt, rng, { answer: slope, unit: "cm³ s⁻¹", tolerance: 0.1, menu: unitMenu("cm³ s⁻¹", "s", "cm³", "gradient"), working: ["The rate of reaction at a point is the gradient of the tangent at that point.", `Read two points on the tangent: (${sig3(from.x)} s, ${sig3(from.y)} cm³) and (${sig3(to.x)} s, ${sig3(to.y)} cm³).`, `Gradient = (${sig3(to.y)} − ${sig3(from.y)}) ÷ (${sig3(to.x)} − ${sig3(from.x)}) ≈ ${show(slope)} cm³ s⁻¹`, "Your reading of the line may differ slightly, which is why a range of answers is accepted."], why: "The gradient of a volume–time graph is the rate in cm³ per second. Use a long section of the tangent." }),
      facts: { t0, vmax: s.vmax, k: s.k } };
  }),
  def("rate-mean", "chemistry", "gradient", "Mean rate between two times", (rng, id) => {
    const s = rateScene(rng), times = rateTimes(s.xAxis), ta = choose(rng, times.slice(0, Math.max(1, times.length - 2))), tb = choose(rng, times.filter((t) => t >= ta + 10));
    const va = s.volume(ta), vb = s.volume(tb), key = (vb - va) / (tb - ta), prompt = `Find the mean rate of reaction between ${ta} s and ${tb} s.`;
    return { title: "Rate graph: mean rate", context: "A student collects the gas made in a reaction and records the volume every few seconds.", prompt,
      figure: figure(s.xAxis, s.yAxis, [{ points: s.points, style: "line" }], [{ kind: "guide", axis: "x", at: ta }, { kind: "guide", axis: "x", at: tb }, { kind: "chord", from: mark(ta, clean(va)), to: mark(tb, clean(vb)) }]),
      answer: numericAnswer(id, prompt, rng, { answer: key, unit: "cm³ s⁻¹", tolerance: 0.07, menu: unitMenu("cm³ s⁻¹", "s", "cm³", "gradient"), working: [`Read the volume at ${ta} s: about ${sig3(va)} cm³. Read the volume at ${tb} s: about ${sig3(vb)} cm³.`, `Mean rate = change in volume ÷ change in time = (${sig3(vb)} − ${sig3(va)}) ÷ (${tb} − ${ta})`, `= ${show(key)} cm³ s⁻¹`], why: "A mean rate over an interval is the gradient of the straight line (the chord) joining the two points on the curve." }),
      facts: { ta, tb } };
  }),
  def("rate-compare", "chemistry", "shape", "Which curve is the faster reaction?", (rng) => {
    const vmax = choose(rng, [40, 48, 50, 60]), pair = choose(rng, [[0.03, 0.06], [0.04, 0.08], [0.05, 0.1], [0.04, 0.07], [0.03, 0.05]]), fastIsA = rng() < 0.5;
    const kA = fastIsA ? pair[1] : pair[0], kB = fastIsA ? pair[0] : pair[1], x = axisFor("Time", "s", 3.2 / pair[0], 1), y = axisFor("Volume of hydrogen", "cm³", vmax, 1.04);
    const curve = (k: number) => sample((t) => vmax * (1 - Math.exp(-k * t)), 0, x.max, 200);
    // Each letter sits just above its own curve where it has reached 80 % of the final volume.
    const tag = (k: number) => mark(clean(-Math.log(0.2) / k), clean(0.8 * vmax + y.max * 0.05));
    const tagA = tag(kA), tagB = tag(kB);
    return { title: "Rate graphs: two experiments", context: "The same mass of magnesium is added to the same volume of excess dilute hydrochloric acid in two experiments, one at 20 °C and one at 40 °C. The volume of hydrogen is recorded against time.", prompt: "Which curve, A or B, shows the experiment at 40 °C?",
      figure: figure(x, y, [{ points: curve(kA), style: "line", name: "A" }, { points: curve(kB), style: "line", name: "B" }], [{ kind: "tag", at: tagA, text: "A" }, { kind: "tag", at: tagB, text: "B" }]),
      answer: choiceAnswer(rng, fastIsA ? "Curve A" : "Curve B", [fastIsA ? "Curve B" : "Curve A", "Both curves, because they end at the same volume", "It cannot be told from the graph"], `The same mass of magnesium gives the same final volume, so the curves level off at the same height. The reaction at the higher temperature is faster, so its curve is steeper at the start and levels off sooner: that is curve ${fastIsA ? "A" : "B"}.`),
      facts: { kA, kB, vmax } };
  }),
  def("gasrate-area", "chemistry", "area", "Volume of gas from a rate graph", (rng, id) => {
    const r0 = choose(rng, [4, 5, 6]), r1 = choose(rng, [2, 3]), t1 = choose(rng, [10, 20]), tEnd = choose(rng, [40, 50, 60]), first = 0.5 * (r0 + r1) * t1, second = 0.5 * r1 * (tEnd - t1), key = first + second;
    const prompt = "Find the total volume of gas made during the reaction.";
    return { title: "Rate of gas production: total volume", context: "A student measures the rate at which a reaction makes gas, in cm³ per second, against time. The reaction finishes when the rate reaches zero.", prompt,
      figure: figure(axisFor("Time", "s", tEnd, 1), axisFor("Rate of gas production", "cm³ s⁻¹", r0, 1.04), [{ points: line([0, r0], [t1, r1], [tEnd, 0]), style: "line" }], [{ kind: "shade", points: line([0, 0], [0, r0], [t1, r1], [tEnd, 0]) }]),
      answer: numericAnswer(id, prompt, rng, { answer: key, unit: "cm³", tolerance: 0.03, menu: unitMenu("cm³", "s", "cm³ s⁻¹", "area"), working: ["The volume of gas made is the area under a graph of the rate of gas production against time.", `Trapezium, 0 to ${t1} s: ½ × (${r0} + ${r1}) × ${t1} = ${show(first)} cm³`, `Triangle, ${t1} to ${tEnd} s: ½ × ${r1} × ${tEnd - t1} = ${show(second)} cm³`, `Total = ${show(key)} cm³`], why: "Rate (cm³ s⁻¹) × time (s) leaves cm³, so the area under the graph is the volume of gas." }),
      facts: { x0: 0, x1: tEnd } };
  }),
  def("halflife-concentration", "chemistry", "read", "Half-life from a concentration–time graph", (rng, id) => {
    const t = choose(rng, [20, 30, 40, 50, 60, 100]), c0 = choose(rng, [0.8, 1, 1.2, 1.6]), prompt = "Find the half-life of the reactant: the time for its concentration to fall to half.";
    return { title: "Concentration–time graph: half-life", context: "The concentration of a reactant is measured as it is used up in a reaction.", prompt,
      figure: figure(axisFor("Time", "s", 4 * t, 1), axisFor("Concentration of reactant", "mol dm⁻³", c0, 1.04), [{ points: sample((x) => c0 * 2 ** (-x / t), 0, 4 * t, 160), style: "line" }]),
      answer: numericAnswer(id, prompt, rng, { answer: t, unit: "s", tolerance: 0.04, menu: ["s", "min", "mol dm⁻³", "mol dm⁻³ s⁻¹"], working: [`The starting concentration is ${c0} mol dm⁻³, so half is ${c0 / 2} mol dm⁻³.`, `The curve reaches ${c0 / 2} mol dm⁻³ at ${t} s.`, `Check: it reaches ${c0 / 4} mol dm⁻³ at ${2 * t} s, so the next halving takes the same time.`, `Half-life = ${t} s`], why: "A constant half-life (each halving takes the same time) is the sign of a first-order reaction." }),
      facts: { c0, t } };
  }),
  def("initial-rate", "chemistry", "gradient", "Initial rate from a concentration–time graph", (rng, id) => {
    const t = choose(rng, [20, 30, 40, 50, 60, 100]), c0 = choose(rng, [0.8, 1, 1.2, 1.6]), key = (c0 * Math.LN2) / t;
    const xAxis = axisFor("Time", "s", 4 * t, 1), yAxis = axisFor("Concentration of reactant", "mol dm⁻³", c0, 1.04), { from, to: end } = tangentSpan(mark(0, c0), -key, xAxis, yAxis);
    const prompt = "A tangent has been drawn at time 0. Use it to find the size of the initial rate of reaction.";
    return { title: "Concentration–time graph: initial rate", context: "The concentration of a reactant is measured as it is used up in a reaction.", prompt,
      figure: figure(xAxis, yAxis, [{ points: sample((x) => c0 * 2 ** (-x / t), 0, 4 * t, 160), style: "line" }], [{ kind: "tangent", from, to: end, at: mark(0, c0) }]),
      answer: numericAnswer(id, prompt, rng, { answer: key, unit: "mol dm⁻³ s⁻¹", tolerance: 0.08, menu: unitMenu("mol dm⁻³ s⁻¹", "s", "mol dm⁻³", "gradient"), working: ["The initial rate is the size of the gradient of the tangent at time 0.", `Read two points on the tangent: (${sig3(from.x)} s, ${sig3(from.y)} mol dm⁻³) and (${sig3(end.x)} s, ${sig3(end.y)} mol dm⁻³).`, `Gradient = (${sig3(end.y)} − ${sig3(from.y)}) ÷ (${sig3(end.x)} − ${sig3(from.x)}) ≈ −${show(key)} mol dm⁻³ s⁻¹`, `The concentration is falling, so the gradient is negative. The size of the initial rate is about ${show(key)} mol dm⁻³ s⁻¹.`], why: "The rate of reaction is the size of the gradient of a concentration–time graph. It is largest at the start, when the concentration is highest." }),
      facts: { c0, t } };
  }),
  def("titration-equivalence", "chemistry", "read", "Equivalence point from a titration curve", (rng, id) => {
    const ve = choose(rng, [20, 22.5, 24, 25, 27.5, 30]), ca = (0.1 * ve) / 25, [xAxis, yAxis] = titrationAxes(ve);
    const volumes = [...range(0, 1, Math.ceil(xAxis.max) + 1), ve, ...[0.05, 0.1, 0.2, 0.4, 0.8].flatMap((d) => [ve - d, ve + d])].filter((v) => v <= xAxis.max);
    const prompt = "Find the volume of sodium hydroxide needed to neutralise the acid exactly (the equivalence point).";
    return { title: "Titration curve: equivalence point", context: "25.0 cm³ of hydrochloric acid of unknown concentration is titrated with 0.100 mol dm⁻³ sodium hydroxide solution at 25 °C. The pH is recorded as the alkali is added.", prompt,
      figure: figure(xAxis, yAxis, [{ points: titrationPoints(volumes, (vb) => titrationPH(ca, 25, 0.1, vb)), style: "line" }]),
      answer: numericAnswer(id, prompt, rng, { answer: ve, unit: "cm³", tolerance: 0.025, menu: ["cm³", "dm³", "mol", "mol dm⁻³"], working: ["The equivalence point is in the middle of the steep, almost vertical part of the curve.", "For a strong acid and a strong alkali it is at pH 7.", `Read across from pH 7 to the curve, then down to the volume axis: ${show(ve)} cm³.`], why: "Read the middle of the vertical section, not the top or the bottom of it. The volume needed to neutralise the acid is the titre." }),
      facts: { ve, ca } };
  }),
  def("titration-concentration", "chemistry", "read", "Acid concentration from a titration curve", (rng, id) => {
    const ve = choose(rng, [20, 22.5, 24, 25, 27.5, 30]), ca = (0.1 * ve) / 25, [xAxis, yAxis] = titrationAxes(ve);
    return numericTitration(rng, id, ve, ca, xAxis, yAxis);
  }),
  def("titration-pka", "chemistry", "read", "pKa from a weak acid titration curve", (rng, id) => {
    const pKa = choose(rng, [3.75, 4.2, 4.76, 4.87]), ve = choose(rng, [22.5, 25, 27.5]), ca = (0.1 * ve) / 25, [xAxis, yAxis] = titrationAxes(ve);
    const volumes = [...range(0, 1, Math.ceil(xAxis.max) + 1), ve / 2, ve, ...[0.1, 0.25, 0.5, 1.5].flatMap((d) => [ve - d, ve + d])].filter((v) => v <= xAxis.max);
    const prompt = "Use the graph to find the pKa of the weak acid HA.";
    return { title: "Weak acid titration: pKa", context: "25.0 cm³ of a weak acid, HA, is titrated with 0.100 mol dm⁻³ sodium hydroxide solution at 25 °C. The pH is recorded as the alkali is added.", prompt,
      figure: figure(xAxis, yAxis, [{ points: titrationPoints(volumes, (vb) => weakAcidPH(ca, 25, 0.1, vb, pKa)), style: "line" }]),
      answer: numericAnswer(id, prompt, rng, { answer: pKa, tolerance: 0.03, working: ["Find the equivalence point: the middle of the steep section of the curve.", `It is at ${show(ve)} cm³, so half-equivalence is at ${show(ve / 2)} cm³.`, "At half-equivalence half of the acid has been neutralised, so [HA] = [A⁻] and pH = pKa.", `Read the pH at ${show(ve / 2)} cm³: about ${show(pKa)}, so pKa ≈ ${show(pKa)}.`], why: "At the half-equivalence point the acid and its salt are present in equal amounts, so the pH equals the pKa of the acid." }),
      facts: { ve, pKa } };
  }, true),
  def("solubility-read", "chemistry", "read", "Read a solubility from a solubility curve", (rng, id) => {
    const s = solubilityScene(rng), t = choose(rng, [20, 30, 40, 50, 60, 70, 80]), key = s.solubility(t), prompt = `What mass of salt X dissolves in 100 g of water at ${t} °C to make a saturated solution?`;
    return { title: "Solubility curve: reading a value", context: "The graph shows how many grams of salt X dissolve in 100 g of water at different temperatures.", prompt,
      figure: figure(s.xAxis, s.yAxis, [{ points: s.points, style: "line" }], [{ kind: "guide", axis: "x", at: t }]),
      answer: numericAnswer(id, prompt, rng, { answer: key, unit: "g", tolerance: 0.04, menu: ["g", "g per 100 g water", "kg", "mol"], working: [`Find ${t} °C on the temperature axis and go up to the curve.`, "Go across to the solubility axis and read the value.", `The curve is at about ${show(key)} g per 100 g of water, so ${show(key)} g dissolves in 100 g.`], why: "A saturated solution holds as much solute as can dissolve at that temperature. The curve gives that mass for 100 g of water." }),
      facts: { t, s0: s.s0, a: s.a, b: s.b } };
  }),
  def("solubility-crystals", "chemistry", "read", "Mass of crystals formed on cooling", (rng, id) => {
    const s = solubilityScene(rng), temps = [20, 30, 40, 50, 60, 70, 80, 90], pairs = temps.flatMap((hot) => temps.filter((cold) => cold < hot && s.solubility(hot) - s.solubility(cold) >= 50).map((cold) => [hot, cold]));
    const [hot, cold] = pairs.length ? choose(rng, pairs) : [90, 20], water = choose(rng, [50, 100, 200]), key = ((s.solubility(hot) - s.solubility(cold)) * water) / 100;
    const prompt = `A saturated solution of salt X containing ${water} g of water at ${hot} °C is cooled to ${cold} °C. What mass of crystals of salt X forms?`;
    return { title: "Solubility curve: crystals on cooling", context: "The graph shows how many grams of salt X dissolve in 100 g of water at different temperatures.", prompt,
      figure: figure(s.xAxis, s.yAxis, [{ points: s.points, style: "line" }], [{ kind: "guide", axis: "x", at: hot }, { kind: "guide", axis: "x", at: cold }]),
      answer: numericAnswer(id, prompt, rng, { answer: key, unit: "g", tolerance: 0.08, menu: ["g", "g per 100 g water", "kg", "mol"], working: [`At ${hot} °C, 100 g of water dissolves about ${show(s.solubility(hot))} g. At ${cold} °C it dissolves about ${show(s.solubility(cold))} g.`, `Per 100 g of water the extra that cannot stay dissolved is ${show(s.solubility(hot))} − ${show(s.solubility(cold))} = ${show(s.solubility(hot) - s.solubility(cold))} g.`, `There are ${water} g of water, so multiply by ${water} ÷ 100: ${show(key)} g of crystals.`], why: "Crystals form because the solubility falls as the solution cools. Do not forget to scale by the mass of water in the question." }),
      facts: { hot, cold, water, s0: s.s0, a: s.a, b: s.b } };
  }),
  def("chem-bestfit", "chemistry", "bestFit", "Choose the line of best fit (chemistry data)", (rng) => bestFitTask(rng, choose(rng, scatterScenes.chemistry), "Chemistry")),
  def("chem-anomaly", "chemistry", "anomaly", "Spot the anomalous result (chemistry data)", (rng) => anomalyTask(rng, choose(rng, scatterScenes.chemistry))),
  def("chem-unit-gradient", "chemistry", "unit", "Unit of a gradient (chemistry graphs)", (rng) => unitTask(rng, "chemistry", "gradient")),
  def("chem-unit-area", "chemistry", "unit", "Unit of an area (chemistry graphs)", (rng) => unitTask(rng, "chemistry", "area")),
];

// ----- Task builders shared by several kinds -----

function interpolateLine(s: DistanceScene, t: number) {
  return interpolate(line([0, 0], [s.tA, s.dA], [s.tA + s.tB, s.dA], [s.total, 0]), t);
}

function numericTitration(rng: Rng, id: string, ve: number, ca: number, xAxis: Axis, yAxis: Axis): TaskBody {
  const volumes = [...range(0, 1, Math.ceil(xAxis.max) + 1), ve, ...[0.05, 0.1, 0.2, 0.4, 0.8].flatMap((d) => [ve - d, ve + d])].filter((v) => v <= xAxis.max);
  const prompt = "Calculate the concentration of the hydrochloric acid.";
  return { title: "Titration curve: concentration of the acid", context: "25.0 cm³ of hydrochloric acid of unknown concentration is titrated with 0.100 mol dm⁻³ sodium hydroxide solution at 25 °C. The pH is recorded as the alkali is added.", prompt,
    figure: figure(xAxis, yAxis, [{ points: titrationPoints(volumes, (vb) => titrationPH(ca, 25, 0.1, vb)), style: "line" }]),
    answer: numericAnswer(id, prompt, rng, { answer: ca, unit: "mol dm⁻³", tolerance: 0.03, menu: ["mol dm⁻³", "mol", "g dm⁻³", "mol dm⁻³ s⁻¹"], working: [`Read the equivalence point from the middle of the steep section: ${show(ve)} cm³.`, `Moles of NaOH = 0.100 × ${show(ve)} ÷ 1000 = ${show((0.1 * ve) / 1000)} mol`, "HCl + NaOH → NaCl + H₂O, so moles of HCl = moles of NaOH.", `Concentration of HCl = ${show((0.1 * ve) / 1000)} ÷ 0.0250 = ${show(ca)} mol dm⁻³`], why: "Use the volume at the equivalence point as the titre, then use the 1 : 1 ratio from the equation." }),
    facts: { ve, ca } };
}

function bestFitTask(rng: Rng, scene: ScatterScene, subjectName: string): TaskBody {
  const data = scatterData(rng, scene, 0.025), fit = fitLine(data), n = data.length;
  const xTop = scene.x.values[n - 1], xAxis = axisFor(scene.x.label, scene.x.unit, xTop, 1.04), top = Math.max(...data.map((p) => p.y)), yAxis = axisFor(scene.y.label, scene.y.unit, top, 1.12);
  const centroid = mark(data.reduce((s, p) => s + p.x, 0) / n, data.reduce((s, p) => s + p.y, 0) / n);
  const tilt = rng() < 0.5 ? 0.6 : 1.5, shift = 0.2 * scene.slope * xTop;
  const lines = [
    { slope: fit.slope, intercept: fit.intercept },
    { slope: fit.slope, intercept: fit.intercept + shift },
    { slope: fit.slope * tilt, intercept: centroid.y - fit.slope * tilt * centroid.x },
  ];
  const order = seededShuffle([0, 1, 2], rng), names = ["A", "B", "C"];
  const labelled = order.map((which, slot) => ({ name: names[slot], which, ...lines[which] }));
  const overlays: Overlay[] = labelled.map((item) => {
    const yAt = (x: number) => item.slope * x + item.intercept, xEnd = item.slope > 0 ? Math.min(xAxis.max, (yAxis.max - item.intercept) / item.slope) : xAxis.max;
    const labelX = clean(Math.max(xAxis.max * 0.1, Math.min(xAxis.max * 0.95, xEnd * 0.96)));
    return { kind: "candidate", name: item.name, from: mark(0, clean(yAt(0))), to: mark(clean(xEnd), clean(yAt(xEnd))), labelAt: mark(labelX, clean(yAt(labelX))) };
  });
  const keyName = labelled.find((item) => item.which === 0)!.name;
  const side = (item: { slope: number; intercept: number }) => ({ below: data.filter((p) => p.y < item.slope * p.x + item.intercept).length, above: data.filter((p) => p.y > item.slope * p.x + item.intercept).length });
  const bad = labelled.filter((item) => item.which !== 0);
  const why = [
    `Line ${keyName} is the line of best fit: ${side(lines[0]).above} points lie above it and ${side(lines[0]).below} below, spread along its whole length.`,
    ...bad.map((item) => item.which === 1 ? `Line ${item.name} has the right gradient but sits too high: ${side(lines[1]).below} of the ${n} points are below it.` : `Line ${item.name} is ${tilt > 1 ? "too steep" : "too shallow"}: the points lie on one side of it at one end and on the other side at the other end.`),
  ].join(" ");
  return {
    title: `${subjectName} data: line of best fit`, context: scene.context, prompt: "Which line, A, B or C, is the best line of best fit for these results?",
    figure: figure(xAxis, yAxis, [{ points: data, style: "points" }], overlays),
    answer: { type: "choice", options: ["Line A", "Line B", "Line C"], answer: names.indexOf(keyName), why },
    facts: { slope: fit.slope, intercept: fit.intercept },
  };
}

function anomalyTask(rng: Rng, scene: ScatterScene): TaskBody {
  const data = scatterData(rng, scene, 0.02), n = data.length, index = randomInt(rng, 1, n - 2), xTop = scene.x.values[n - 1];
  const direction = rng() < 0.5 ? 1 : -1, shift = direction * (0.16 + 0.1 * rng()) * scene.slope * xTop;
  data[index] = { x: data[index].x, y: Number(Math.max(data[index].y + shift, data[index].y * 0.1).toPrecision(3)) };
  const others = data.filter((_, i) => i !== index), fit = fitLine(others), expected = fit.slope * data[index].x + fit.intercept, gap = data[index].y - expected;
  const xAxis = axisFor(scene.x.label, scene.x.unit, xTop, 1.04), yAxis = axisFor(scene.y.label, scene.y.unit, Math.max(...data.map((p) => p.y)), 1.1);
  const units = scene.y.unit ? ` ${scene.y.unit}` : "";
  const why = `Point ${letter(index)} is at (${show(data[index].x)}, ${show(data[index].y)}). The other seven points lie close to a straight line through the origin, which predicts about ${sig3(expected)}${units} at ${show(data[index].x)}. Point ${letter(index)} is ${sig3(Math.abs(gap))}${units} ${gap > 0 ? "above" : "below"} the trend, far more than the scatter of the rest.`;
  return {
    title: "Anomalous result", context: scene.context, prompt: "One of these results is anomalous. Which point is it?",
    figure: figure(xAxis, yAxis, [{ points: data, style: "points" }], [], { letters: true }),
    answer: { type: "choice", options: data.map((_, i) => `Point ${letter(i)}`), answer: index, why }, facts: { index },
  };
}

function unitTask(rng: Rng, subject: SkillSubject, operation: "gradient" | "area"): TaskBody {
  const scene = choose(rng, unitScenes[subject].filter((item) => item[operation])), x = scene.x.unit, y = scene.y.unit;
  const key = operation === "gradient" ? divideUnits(y, x) : multiplyUnits(y, x);
  const wrong = unitMenu(key, x, y, operation).filter((unit) => unit !== key).slice(0, 3);
  const meaning = operation === "gradient" ? scene.gradient : scene.area, note = operation === "gradient" ? scene.gradientNote : scene.areaNote;
  const how = operation === "gradient" ? `The gradient is the change in ${lower(scene.y.label)} (${y}) divided by the change in ${lower(scene.x.label)} (${x}): ${y} ÷ ${x} = ${key}.` : `The area is ${lower(scene.y.label)} (${y}) multiplied by ${lower(scene.x.label)} (${x}): ${y} × ${x} = ${key}.`;
  const prompt = `What is the unit of the ${operation} of this graph?`;
  return {
    title: `Unit of the ${operation}: ${scene.title}`, context: `The graph shows ${scene.title}.${meaning ? ` The ${operation} of the graph represents ${meaning}.` : ""}`, prompt,
    figure: unitFigure(scene),
    answer: choiceAnswer(rng, key, wrong, `${how} ${meaning ? `This unit is for ${meaning}.` : ""}${note ? ` ${note}` : ""}`.trim()),
    facts: { areaMode: operation === "area" ? 1 : 0 },
  };
}

// ----- The public face -----

export const taskKinds = defs.map(({ kind, subject, skill, advanced, name }) => ({ kind, subject, skill, advanced, name }));
const defOf = (kind: TaskKind) => defs.find((item) => item.kind === kind) as Def;

/** One task from a seed. The same kind and seed always give the same task. */
export function generateTask(kind: TaskKind, seed: number): GraphTask {
  const d = defOf(kind), id = `${d.subject === "physics" ? "phy" : "chem"}-gs-${kind}-${seed}`;
  return { id, kind, seed, subject: d.subject, skill: d.skill, advanced: d.advanced, ...d.make(makeRng(hashSeed(kind, seed)), id) };
}

export type SetRequest = { seed: number; subject: SkillSubject; /** Only tasks that practise this skill. */ skill?: GraphSkill; /** Include A level tasks. */ advanced?: boolean; count?: number };

/** A set of tasks for one seed: skills taken in turn, so a mixed set covers different skills. The same request always gives the same set. */
export function generateSet({ seed, subject, skill, advanced = false, count = 6 }: SetRequest): GraphTask[] {
  const available = defs.filter((item) => item.subject === subject && (advanced || !item.advanced) && (!skill || item.skill === skill));
  const rng = makeRng(hashSeed("set", seed, subject, skill ?? "all", advanced ? 1 : 0));
  const pass = () => {
    const groups = new Map<GraphSkill, Def[]>();
    for (const item of available) groups.set(item.skill, [...(groups.get(item.skill) ?? []), item]);
    const queues = seededShuffle([...groups.values()], rng).map((list) => seededShuffle(list, rng));
    const order: Def[] = [];
    for (let round = 0; queues.some((queue) => queue.length > round); round++) for (const queue of queues) if (queue[round]) order.push(queue[round]);
    return order;
  };
  const order: Def[] = [];
  while (available.length && order.length < count) order.push(...pass());
  return order.slice(0, count).map((item, index) => generateTask(item.kind, hashSeed("task", seed, index) % 1_000_000_007));
}

/** Courses at AS and A level (and the International equivalents) also get the advanced tasks. */
export const isAdvancedLevel = (level: string) => ["as", "a", "ias", "ial", "dp-sl", "dp-hl"].includes(level);

/** The accepted range, as text: "2.4 to 2.6". */
export const rangeText = (answer: NumericAnswer) => `${sig3(answer.low)} to ${sig3(answer.high)}`;

export type FigureTable = { name?: string; headers: [string, string]; rows: [string, string][] };
/** The plotted values as tables, for people who cannot use the picture. Long curves are shown at about a dozen evenly spaced points. */
export function figureTables(fig: Figure): FigureTable[] {
  return fig.series.map((series) => {
    const pts = series.points, picks = pts.length <= 14 ? pts.map((_, i) => i) : Array.from({ length: 13 }, (_, i) => Math.round((i * (pts.length - 1)) / 12));
    return { name: series.name ? `Curve ${series.name}` : undefined, headers: [axisTitle(fig.x), axisTitle(fig.y)], rows: unique(picks).map((i) => [sig3(pts[i].x), sig3(pts[i].y)] as [string, string]) };
  });
}

/** Which kind of component a current–voltage curve is, read from its shape (used to check the answer to "which component?"). */
export function classifyIV(points: Point[]): "resistor" | "lamp" | "diode" | "thermistor" {
  const top = points[points.length - 1], half = interpolate(points, top.x / 2);
  if (half < 0.05 * top.y) return "diode";
  const ratio = (2 * half) / top.y; // 1 for a straight line through the origin, above 1 if the curve flattens, below 1 if it steepens
  return Math.abs(ratio - 1) < 0.02 ? "resistor" : ratio > 1 ? "lamp" : "thermistor";
}

// ----- Progress -----

export type SkillTally = { tried: number; right: number };
/** What is kept for a student: the seed of the set they are on (so a reload shows the same graphs) and how each skill has gone. */
export type GraphRecord = { seed: number; skills: Partial<Record<GraphSkill, SkillTally>> };
export const emptyGraphRecord: GraphRecord = { seed: 1, skills: {} };

/** Makes whatever was read from storage safe to use. */
export function normaliseGraphRecord(raw: unknown): GraphRecord {
  const source = (raw && typeof raw === "object" ? raw : {}) as Partial<GraphRecord>;
  const seed = Number.isInteger(source.seed) && (source.seed as number) >= 1 && (source.seed as number) <= 99_999 ? (source.seed as number) : 1;
  const skills: GraphRecord["skills"] = {};
  const stored = source.skills && typeof source.skills === "object" ? source.skills : {};
  for (const skill of graphSkills) {
    const tally = (stored as Record<string, Partial<SkillTally> | undefined>)[skill];
    const tried = Number(tally?.tried), right = Number(tally?.right);
    if (Number.isFinite(tried) && Number.isFinite(right) && tried >= 1) skills[skill] = { tried: Math.floor(tried), right: Math.min(Math.floor(right), Math.floor(tried)) };
  }
  return { seed, skills };
}

/** Counts one marked answer towards a skill. */
export function recordGraphAnswer(record: GraphRecord, skill: GraphSkill, ok: boolean): GraphRecord {
  const before = record.skills[skill] ?? { tried: 0, right: 0 };
  return { ...record, skills: { ...record.skills, [skill]: { tried: before.tried + 1, right: before.right + (ok ? 1 : 0) } } };
}

/** A new seed that is never the one the student is already on. `fresh` comes from newSeed() in an event handler. */
export const differentSeed = (current: number, fresh: number) => (fresh === current ? (fresh % 99_998) + 1 : fresh);
