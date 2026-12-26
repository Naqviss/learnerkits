import { describe, expect, it } from "vitest";
import { checkNumeric } from "@/lib/content/check";
import {
  areaUnder, axisFor, classifyIV, differentSeed, divideUnits, emptyGraphRecord, normaliseGraphRecord, recordGraphAnswer, figureTables, firstXAt, fitLine, formatUnit, generateSet, generateTask, graphSkills, interpolate, isAdvancedLevel, multiplyUnits,
  parseUnit, rangeText, slopeAt, slopeBetween, sumSquares, taskKinds,
  type ChoiceAnswer, type GraphTask, type NumericAnswer, type Overlay, type Point, type TaskKind,
} from "@/lib/study/graphSkills";

const seeds = [1, 2, 3, 17, 42, 99, 1234, 31337, 90210, 424242];
const numeric = (task: GraphTask) => task.answer as NumericAnswer;
const choice = (task: GraphTask) => task.answer as ChoiceAnswer;
const data = (task: GraphTask, series = 0) => task.figure.series[series].points;
const overlay = <K extends Overlay["kind"]>(task: GraphTask, kind: K) => task.figure.overlays.find((item) => item.kind === kind) as Extract<Overlay, { kind: K }>;
const near = (actual: number, expected: number, relative: number, message = "") => expect(expected === 0 ? Math.abs(actual) : Math.abs(actual - expected) / Math.abs(expected), `${message} ${actual} against ${expected}`).toBeLessThanOrEqual(expected === 0 ? 1e-9 : relative);
const each = (kind: TaskKind, check: (task: GraphTask, seed: number) => void) => { for (const seed of seeds) check(generateTask(kind, seed), seed); };
const chosenText = (task: GraphTask) => choice(task).options[choice(task).answer];

describe("the catalogue", () => {
  it("has at least 12 distinct tasks across both subjects, and every skill in both", () => {
    expect(taskKinds.length).toBeGreaterThanOrEqual(12);
    expect(new Set(taskKinds.map((item) => item.kind)).size).toBe(taskKinds.length);
    for (const subject of ["physics", "chemistry"] as const) {
      const own = taskKinds.filter((item) => item.subject === subject);
      expect(own.length, subject).toBeGreaterThanOrEqual(8);
      for (const skill of graphSkills) expect(own.some((item) => item.skill === skill), `${subject} ${skill}`).toBe(true);
    }
  });
  it("has every graph the brief names", () => {
    const names = taskKinds.map((item) => item.name.toLowerCase()).join(" | ");
    for (const word of ["speed–time", "distance–time", "force–extension", "current–voltage", "filament lamp", "half-life", "cooling", "pressure–volume", "rate", "concentration–time", "titration", "solubility"]) expect(names, word).toContain(word);
  });
});

describe("generators are deterministic for a seed and vary between seeds", () => {
  it("gives identical tasks for the same kind and seed", () => {
    for (const { kind } of taskKinds) for (const seed of seeds) expect(generateTask(kind, seed), `${kind} ${seed}`).toEqual(generateTask(kind, seed));
  });
  it("gives different tasks for different seeds", () => {
    for (const { kind } of taskKinds) {
      const distinct = new Set(Array.from({ length: 40 }, (_, seed) => seed + 1).map((seed) => JSON.stringify(generateTask(kind, seed).figure) + JSON.stringify(generateTask(kind, seed).prompt)));
      expect(distinct.size, kind).toBeGreaterThan(2);
    }
  });
  it("gives the same set for the same request and a different one for a new seed", () => {
    const request = { seed: 77, subject: "physics" as const };
    expect(generateSet(request)).toEqual(generateSet(request));
    expect(generateSet(request).map((task) => task.id)).not.toEqual(generateSet({ ...request, seed: 78 }).map((task) => task.id));
  });
});

describe("every task is well formed", () => {
  it("has a sane figure and a valid key", () => {
    for (const { kind } of taskKinds) for (const seed of seeds) {
      const task = generateTask(kind, seed), { x, y } = task.figure;
      expect(task.id.startsWith(task.subject === "physics" ? "phy-" : "chem-"), task.id).toBe(true);
      for (const axis of [x, y]) {
        expect(axis.max, task.id).toBeGreaterThan(axis.min);
        expect(axis.major, task.id).toBeGreaterThan(0);
        expect(axis.minor, task.id).toBeGreaterThan(0);
        expect(axis.minor, task.id).toBeLessThan(axis.major);
        expect(axis.max / axis.major, task.id).toBeLessThanOrEqual(9);
        expect(Math.abs(axis.max / axis.major - Math.round(axis.max / axis.major)), task.id).toBeLessThan(1e-6);
      }
      for (const series of task.figure.series) {
        expect(series.points.length, task.id).toBeGreaterThanOrEqual(2);
        for (const point of series.points) {
          expect(Number.isFinite(point.x) && Number.isFinite(point.y), task.id).toBe(true);
          expect(point.x, `${task.id} x in range`).toBeGreaterThanOrEqual(x.min - 1e-9);
          expect(point.x, `${task.id} x in range`).toBeLessThanOrEqual(x.max + 1e-9);
          expect(point.y, `${task.id} y in range`).toBeGreaterThanOrEqual(y.min - 1e-9);
          expect(point.y, `${task.id} y in range`).toBeLessThanOrEqual(y.max + 1e-9);
        }
      }
      expect(task.title.length, task.id).toBeGreaterThan(8);
      expect(task.context.length, task.id).toBeGreaterThan(20);
      expect(task.prompt.length, task.id).toBeGreaterThan(10);
      expect(task.figure.caption.length, task.id).toBeGreaterThan(10);
      if (task.answer.type === "choice") {
        const a = task.answer;
        expect(Number.isInteger(a.answer) && a.answer >= 0 && a.answer < a.options.length, task.id).toBe(true);
        expect(new Set(a.options).size, `${task.id} options distinct`).toBe(a.options.length);
        expect(a.options.length, task.id).toBeGreaterThanOrEqual(3);
        expect(a.why.length, task.id).toBeGreaterThan(30);
      } else {
        const q = task.answer.question;
        expect(Number.isFinite(q.answer) && q.answer > 0, `${task.id} key ${q.answer}`).toBe(true);
        expect(q.working.length, task.id).toBeGreaterThanOrEqual(3);
        expect(q.why.length, task.id).toBeGreaterThan(30);
        expect(q.tolerance, task.id).toBeGreaterThan(0);
        expect(q.tolerance, task.id).toBeLessThanOrEqual(0.1);
        if (q.unit) { expect(task.answer.menu, task.id).toContain(q.unit); for (const alt of q.units ?? []) expect(task.answer.menu, task.id).toContain(alt); expect(task.answer.menu.length, task.id).toBeGreaterThanOrEqual(3); }
        else expect(task.answer.menu, task.id).toEqual([]);
        expect(task.answer.low, task.id).toBeLessThan(q.answer);
        expect(task.answer.high, task.id).toBeGreaterThan(q.answer);
      }
    }
  });
  it("marks the exact key right and a wrong value or unit wrong, with checkNumeric", () => {
    for (const { kind } of taskKinds) for (const seed of seeds) {
      const task = generateTask(kind, seed);
      if (task.answer.type !== "numeric") continue;
      const q = task.answer.question, unit = q.unit ?? "";
      expect(checkNumeric(q, String(q.answer), unit).correct, `${task.id} exact key`).toBe(true);
      expect(checkNumeric(q, String(q.answer * (1 + 0.9 * (q.tolerance ?? 0.01))), unit).valueOk, `${task.id} inside tolerance`).toBe(true);
      expect(checkNumeric(q, String(q.answer * (1 - 0.9 * (q.tolerance ?? 0.01))), unit).valueOk, `${task.id} inside tolerance`).toBe(true);
      expect(checkNumeric(q, String(q.answer * 1.5), unit).correct, `${task.id} 50 % out`).toBe(false);
      expect(checkNumeric(q, String(q.answer / 2), unit).correct, `${task.id} half`).toBe(false);
      if (q.unit) {
        const wrong = task.answer.menu.find((item) => item !== q.unit && !(q.units ?? []).includes(item)) as string;
        expect(checkNumeric(q, String(q.answer), wrong).correct, `${task.id} wrong unit ${wrong}`).toBe(false);
        expect(checkNumeric(q, String(q.answer), wrong).valueOk, task.id).toBe(true);
        expect(checkNumeric(q, String(q.answer), "").correct, `${task.id} no unit`).toBe(false);
        for (const alt of q.units ?? []) expect(checkNumeric(q, String(q.answer), alt).correct, `${task.id} ${alt}`).toBe(true);
      }
      expect(rangeText(task.answer).length).toBeGreaterThan(3);
    }
  });
  it("builds a text table of the plotted values for every figure", () => {
    for (const { kind } of taskKinds) {
      const task = generateTask(kind, 5), tables = figureTables(task.figure);
      expect(tables.length).toBe(task.figure.series.length);
      for (const table of tables) { expect(table.rows.length).toBeGreaterThanOrEqual(2); expect(table.rows.length).toBeLessThanOrEqual(14); }
    }
  });
});

describe("numeric keys re-derive from the plotted data: physics", () => {
  it("speed–time gradient is the gradient of the highlighted straight part", () => {
    each("speed-gradient", (task) => {
      const seg = overlay(task, "segment"), q = numeric(task).question;
      near(interpolate(data(task), seg.from.x), seg.from.y, 1e-9); near(interpolate(data(task), seg.to.x), seg.to.y, 1e-9);
      near(Math.abs(slopeBetween(data(task), seg.from.x, seg.to.x)), q.answer, 1e-9);
      expect(q.unit).toBe("m s⁻²");
    });
  });
  it("speed–time area is the area under the shaded stretch", () => {
    each("speed-area", (task) => {
      const shade = overlay(task, "shade").points, x0 = Math.min(...shade.map((p) => p.x)), x1 = Math.max(...shade.map((p) => p.x));
      near(areaUnder(data(task), x0, x1), numeric(task).question.answer, 1e-9);
    });
  });
  it("distance–time gradient is the speed of the highlighted part", () => {
    each("distance-gradient", (task) => {
      const seg = overlay(task, "segment");
      near(Math.abs(slopeBetween(data(task), seg.from.x, seg.to.x)), numeric(task).question.answer, 1e-9);
      expect(numeric(task).question.unit).toBe("m s⁻¹");
    });
  });
  it("distance–time shape follows the slope of the highlighted part", () => {
    each("distance-shape", (task) => {
      const seg = overlay(task, "segment"), slope = slopeBetween(data(task), seg.from.x, seg.to.x);
      const expected = Math.abs(slope) < 1e-9 ? "Stationary" : slope > 0 ? "Moving away at a steady speed" : "Returning at a steady speed";
      expect(chosenText(task)).toBe(expected);
    });
  });
  it("spring constant is the gradient of the straight part, converted to N m⁻¹", () => {
    each("spring-k", (task) => {
      const seg = overlay(task, "segment");
      near(slopeBetween(data(task), 0, seg.to.x) * 100, numeric(task).question.answer, 1e-9);
      near(slopeBetween(data(task), 0, task.facts.xp / 2) * 100, numeric(task).question.answer, 1e-9);
      // beyond the limit the graph flattens
      expect(slopeBetween(data(task), task.facts.xp, task.facts.xp + 3)).toBeLessThan(slopeBetween(data(task), 0, task.facts.xp));
    });
  });
  it("spring work is the area under the graph in joules", () => {
    each("spring-work", (task) => {
      near((areaUnder(data(task), 0, task.facts.xw) / 100), numeric(task).question.answer, 1e-9);
      near(0.5 * (numeric(task).question.answer * 0 + task.facts.kPerCm * task.facts.xw) * (task.facts.xw / 100), numeric(task).question.answer, 1e-9);
    });
  });
  it("resistance is V ÷ I on either orientation", () => {
    each("resistor-r", (task) => {
      const last = data(task)[data(task).length - 1], r = task.figure.x.label === "Potential difference" ? last.x / last.y : last.y / last.x;
      near(r, numeric(task).question.answer, 1e-9);
      expect(task.facts.ivOrientation).toBe(task.figure.x.label === "Potential difference" ? 1 : 0);
    });
  });
  it("the component answer matches the shape of the curve", () => {
    const names: Record<string, string> = { resistor: "A fixed resistor", lamp: "A filament lamp", diode: "A diode", thermistor: "A thermistor (negative temperature coefficient)" };
    const seen = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) { const task = generateTask("iv-identify", seed), type = classifyIV(data(task)); expect(chosenText(task), `${seed}`).toBe(names[type]); seen.add(type); }
    expect(seen.size).toBe(4);
  });
  it("lamp resistance is V ÷ I read off the curve at the stated voltage", () => {
    each("lamp-resistance", (task) => {
      const v0 = task.facts.v0, i = interpolate(data(task), v0);
      near(v0 / i, numeric(task).question.answer, 0.005);
      expect(overlay(task, "guide").at).toBe(v0);
      // the gradient is NOT the resistance: it would give a different answer
      expect(Math.abs(slopeAt(data(task), v0) - 1 / numeric(task).question.answer)).toBeGreaterThan(1e-3);
    });
  });
  it("half-life is the time to fall to half, and to half again", () => {
    each("halflife", (task) => {
      const n0 = data(task)[0].y, t = numeric(task).question.answer;
      near(firstXAt(data(task), n0 / 2) as number, t, 0.005); near(firstXAt(data(task), n0 / 4) as number, 2 * t, 0.005);
    });
    each("halflife-background", (task) => {
      const b = task.facts.b, total = data(task)[0].y, t = numeric(task).question.answer;
      near(total - b, task.facts.a, 1e-9);
      near(firstXAt(data(task), b + (total - b) / 2) as number, t, 0.005);
      expect(overlay(task, "guide").at).toBe(b);
      // reading half of the total instead of half of the corrected rate gives a different time
      expect(Math.abs((firstXAt(data(task), total / 2) as number) - t) / t).toBeGreaterThan(0.1);
    });
  });
  it("cooling rate is the gradient of the tangent, and the tangent has the curve's gradient where it touches", () => {
    each("cooling-rate", (task) => {
      const tan = overlay(task, "tangent"), key = numeric(task).question.answer;
      near(Math.abs((tan.to.y - tan.from.y) / (tan.to.x - tan.from.x)), key, 1e-6);
      near(Math.abs(slopeAt(data(task), tan.at.x)), key, 0.01);
      near(interpolate(data(task), tan.at.x), tan.at.y, 0.002);
      expect(tan.from.x).toBeGreaterThanOrEqual(0);
    });
  });
  it("the gas-law shape follows the data", () => {
    each("pv-shape", (task) => {
      const pts = data(task), product = pts.map((p) => (task.facts.reciprocal ? p.y / p.x : p.y * p.x));
      if (task.facts.reciprocal) near(Math.min(...product), Math.max(...product), 1e-6); else near(Math.min(...product), Math.max(...product), 0.005);
      expect(chosenText(task)).toContain("inversely proportional");
      expect(choice(task).options.filter((item) => item.includes("inversely")).length).toBe(1);
    });
  });
  it("work done by a gas is the area under the line", () => {
    each("pv-work", (task) => near(areaUnder(data(task), task.facts.v1, task.facts.v2), numeric(task).question.answer, 1e-9));
  });
});

describe("numeric keys re-derive from the plotted data: chemistry", () => {
  it("reads a volume at a stated time", () => {
    each("rate-read", (task) => near(interpolate(data(task), task.facts.t), numeric(task).question.answer, 0.002));
  });
  it("finds the gradient of a tangent to the volume curve", () => {
    each("rate-tangent", (task) => {
      const tan = overlay(task, "tangent"), key = numeric(task).question.answer;
      near(slopeAt(data(task), task.facts.t0), key, 0.01);
      near((tan.to.y - tan.from.y) / (tan.to.x - tan.from.x), key, 1e-6);
      near(interpolate(data(task), tan.at.x), tan.at.y, 0.002);
      expect(tan.from.y).toBeGreaterThanOrEqual(0); expect(tan.to.y).toBeLessThanOrEqual(task.figure.y.max);
    });
  });
  it("finds a mean rate from two readings", () => {
    each("rate-mean", (task) => near(slopeBetween(data(task), task.facts.ta, task.facts.tb), numeric(task).question.answer, 0.002));
  });
  it("names the faster reaction as the curve that is steeper at the start", () => {
    each("rate-compare", (task) => {
      const [a, b] = [slopeBetween(data(task, 0), 0, 3), slopeBetween(data(task, 1), 0, 3)], key = chosenText(task);
      expect(key).toBe(a > b ? "Curve A" : "Curve B");
      near(data(task, 0)[data(task, 0).length - 1].y, data(task, 1)[data(task, 1).length - 1].y, 0.07);
    });
  });
  it("finds the volume of gas from the area under a rate graph", () => {
    each("gasrate-area", (task) => near(areaUnder(data(task), task.facts.x0, task.facts.x1), numeric(task).question.answer, 1e-9));
  });
  it("finds the half-life from a concentration curve", () => {
    each("halflife-concentration", (task) => {
      const c0 = data(task)[0].y, t = numeric(task).question.answer;
      near(firstXAt(data(task), c0 / 2) as number, t, 0.005); near(firstXAt(data(task), c0 / 4) as number, 2 * t, 0.005);
    });
  });
  it("finds the initial rate from the tangent at time 0", () => {
    each("initial-rate", (task) => {
      const tan = overlay(task, "tangent"), key = numeric(task).question.answer;
      near(Math.abs((tan.to.y - tan.from.y) / (tan.to.x - tan.from.x)), key, 1e-6);
      near(Math.abs(slopeBetween(data(task), 0, task.facts.t / 80)), key, 0.01);
      near(tan.from.y, data(task)[0].y, 1e-9);
    });
  });
  it("finds the equivalence point at the steepest part of a titration curve, at pH 7", () => {
    for (const kind of ["titration-equivalence", "titration-concentration"] as const) each(kind, (task) => {
      const pts = data(task), ve = task.facts.ve;
      let steepest = 0, at = 0;
      for (let i = 1; i < pts.length; i++) { const s = Math.abs((pts[i].y - pts[i - 1].y) / (pts[i].x - pts[i - 1].x)); if (s > steepest) { steepest = s; at = (pts[i].x + pts[i - 1].x) / 2; } }
      expect(Math.abs(at - ve), `${kind} steepest at ${at}`).toBeLessThan(0.1);
      near(interpolate(pts, ve), 7, 1e-6);
      expect(pts[0].y).toBeLessThan(2); expect(pts[pts.length - 1].y).toBeGreaterThan(12);
      if (kind === "titration-equivalence") near(numeric(task).question.answer, ve, 1e-9); else near(numeric(task).question.answer, (0.1 * ve) / 25, 1e-9);
    });
  });
  it("finds the pKa as the pH at half the equivalence volume", () => {
    each("titration-pka", (task) => {
      const pts = data(task), ve = task.facts.ve;
      let steepest = 0, at = 0;
      for (let i = 1; i < pts.length; i++) { const s = (pts[i].y - pts[i - 1].y) / (pts[i].x - pts[i - 1].x); if (s > steepest) { steepest = s; at = (pts[i].x + pts[i - 1].x) / 2; } }
      expect(Math.abs(at - ve), "steepest part is the equivalence point").toBeLessThan(0.6);
      expect(Math.abs(interpolate(pts, ve / 2) - numeric(task).question.answer)).toBeLessThan(0.03);
      expect(interpolate(pts, ve)).toBeGreaterThan(7.5); // a weak acid is above pH 7 at equivalence
      expect(numeric(task).question.unit).toBeUndefined();
    });
  });
  it("reads a solubility and a mass of crystals from the curve", () => {
    each("solubility-read", (task) => near(interpolate(data(task), task.facts.t), numeric(task).question.answer, 1e-9));
    each("solubility-crystals", (task) => {
      const { hot, cold, water } = task.facts;
      near(((interpolate(data(task), hot) - interpolate(data(task), cold)) * water) / 100, numeric(task).question.answer, 1e-9);
      expect(hot).toBeGreaterThan(cold);
    });
  });
});

describe("best fit and anomalies", () => {
  it("gives the best-fit key the smallest sum of squares by a wide margin", () => {
    for (const kind of ["phy-bestfit", "chem-bestfit"] as const) for (let seed = 1; seed <= 40; seed++) {
      const task = generateTask(kind, seed), pts = data(task), fit = fitLine(pts), best = choice(task).answer;
      const lines = overlay(task, "candidate" as const) && (task.figure.overlays.filter((item) => item.kind === "candidate") as Extract<Overlay, { kind: "candidate" }>[]);
      expect(lines.length).toBe(3);
      const params = lines.map((item) => { const slope = (item.to.y - item.from.y) / (item.to.x - item.from.x); return { slope, intercept: item.from.y - slope * item.from.x }; });
      const scores = params.map((line) => sumSquares(pts, line));
      expect(scores[best], `${kind} ${seed}`).toBe(Math.min(...scores));
      for (let i = 0; i < 3; i++) if (i !== best) expect(scores[i], `${kind} ${seed} line ${"ABC"[i]}`).toBeGreaterThan(scores[best] * 8);
      near(params[best].slope, fit.slope, 1e-3); expect(Math.abs(params[best].intercept - fit.intercept)).toBeLessThan(1e-3 * Math.abs(fit.slope) * task.figure.x.max + 1e-6);
      expect(lines.map((item) => item.name)).toEqual(["A", "B", "C"]);
      expect(choice(task).options).toEqual(["Line A", "Line B", "Line C"]);
    }
  });
  it("puts the best-fit key in different places for different seeds", () => {
    const places = new Set(Array.from({ length: 30 }, (_, seed) => choice(generateTask("phy-bestfit", seed + 1)).answer));
    expect(places.size).toBe(3);
  });
  it("makes the anomalous point the one furthest from the trend of the others", () => {
    for (const kind of ["phy-anomaly", "chem-anomaly"] as const) for (let seed = 1; seed <= 40; seed++) {
      const task = generateTask(kind, seed), pts = data(task);
      const key = choice(task).answer, trend = fitLine(pts.filter((_, j) => j !== key));
      const gaps = pts.map((p) => Math.abs(p.y - (trend.slope * p.x + trend.intercept)));
      const others = gaps.filter((_, i) => i !== key);
      expect(gaps[key], `${kind} ${seed} stands out`).toBeGreaterThan(4 * Math.max(...others));
      // and no other point is a better candidate when it is left out instead
      const leaveOut = pts.map((p, i) => { const fit = fitLine(pts.filter((_, j) => j !== i)); return sumSquares(pts.filter((_, j) => j !== i), fit); });
      expect(leaveOut.indexOf(Math.min(...leaveOut)), `${kind} ${seed} best leave-one-out`).toBe(key);
      expect(task.figure.letters).toBe(true);
      expect(choice(task).options.length).toBe(pts.length);
      expect(choice(task).options[choice(task).answer]).toBe(`Point ${"ABCDEFGH"[choice(task).answer]}`);
    }
  });
});

describe("units", () => {
  it("does arithmetic on units written as the platform writes them", () => {
    expect(formatUnit(parseUnit("mol dm⁻³ s⁻¹"))).toBe("mol dm⁻³ s⁻¹");
    expect(divideUnits("m s⁻¹", "s")).toBe("m s⁻²");
    expect(multiplyUnits("m s⁻¹", "s")).toBe("m");
    expect(divideUnits("N", "cm")).toBe("N cm⁻¹");
    expect(multiplyUnits("kPa", "dm³")).toBe("kPa dm³");
    expect(divideUnits("V", "A")).toBe("V A⁻¹");
    expect(divideUnits("°C", "min")).toBe("°C min⁻¹");
    expect(divideUnits("mol dm⁻³", "s")).toBe("mol dm⁻³ s⁻¹");
    expect(multiplyUnits("mol dm⁻³ s⁻¹", "s")).toBe("mol dm⁻³");
    expect(multiplyUnits("counts s⁻¹", "s")).toBe("counts");
    expect(divideUnits("cm³", "s")).toBe("cm³ s⁻¹");
    expect(divideUnits("kJ", "mol")).toBe("kJ mol⁻¹");
    expect(multiplyUnits("A", "s")).toBe("A s");
    expect(divideUnits("m", "m")).toBe("");
  });
  it("gives the unit of the gradient or area from the plotted axes, and one right option only", () => {
    for (const kind of ["phy-unit-gradient", "phy-unit-area", "chem-unit-gradient", "chem-unit-area"] as const) for (let seed = 1; seed <= 60; seed++) {
      const task = generateTask(kind, seed), { x, y } = task.figure, key = chosenText(task);
      expect(key, `${kind} ${seed}`).toBe(task.facts.areaMode ? multiplyUnits(y.unit, x.unit) : divideUnits(y.unit, x.unit));
      expect(key.length).toBeGreaterThan(0);
      expect(choice(task).options.length).toBe(4);
      expect(choice(task).options.filter((item) => item === key).length).toBe(1);
      // none of the wrong options can be the right unit written another way
      for (const other of choice(task).options) if (other !== key) expect(formatUnit(parseUnit(other)), other).not.toBe(key);
    }
  });
  it("covers several different graphs in the unit tasks", () => {
    for (const kind of ["phy-unit-gradient", "phy-unit-area", "chem-unit-gradient", "chem-unit-area"] as const) expect(new Set(Array.from({ length: 40 }, (_, seed) => generateTask(kind, seed + 1).title)).size, kind).toBeGreaterThanOrEqual(2);
  });
});

describe("sets", () => {
  it("hold six tasks for one subject with several skills", () => {
    for (const subject of ["physics", "chemistry"] as const) for (let seed = 1; seed <= 20; seed++) {
      const set = generateSet({ seed, subject });
      expect(set).toHaveLength(6);
      expect(set.every((task) => task.subject === subject)).toBe(true);
      expect(new Set(set.map((task) => task.kind)).size, `${subject} ${seed} no repeated task`).toBe(6);
      expect(new Set(set.map((task) => task.skill)).size, `${subject} ${seed} skills`).toBeGreaterThanOrEqual(4);
      expect(new Set(set.map((task) => task.id)).size).toBe(6);
    }
  });
  it("leave out A level tasks for school courses and include them for advanced courses", () => {
    for (let seed = 1; seed <= 20; seed++) for (const subject of ["physics", "chemistry"] as const) expect(generateSet({ seed, subject, count: 30 }).some((task) => task.advanced), `${subject} ${seed}`).toBe(false);
    expect(generateSet({ seed: 1, subject: "physics", advanced: true, count: 40 }).some((task) => task.advanced)).toBe(true);
    expect(generateSet({ seed: 1, subject: "chemistry", advanced: true, count: 40 }).some((task) => task.advanced)).toBe(true);
    expect(isAdvancedLevel("a")).toBe(true); expect(isAdvancedLevel("igcse")).toBe(false); expect(isAdvancedLevel("gcse")).toBe(false); expect(isAdvancedLevel("ial")).toBe(true);
  });
  it("can practise one skill, repeating the task kind with new data when there are not enough kinds", () => {
    for (const skill of graphSkills) for (const subject of ["physics", "chemistry"] as const) {
      const set = generateSet({ seed: 5, subject, skill, count: 6 });
      expect(set).toHaveLength(6);
      expect(set.every((task) => task.skill === skill && task.subject === subject), `${subject} ${skill}`).toBe(true);
      expect(new Set(set.map((task) => task.id)).size, `${subject} ${skill}`).toBe(6);
    }
  });
});

describe("axes", () => {
  it("make tidy grids that cover the data", () => {
    for (const top of [0.5, 1, 4.7, 12, 24, 40, 63, 95, 130, 800, 1280]) {
      const axis = axisFor("x", "u", top);
      expect(axis.max).toBeGreaterThanOrEqual(top);
      expect(axis.max / axis.major).toBeLessThanOrEqual(8);
      expect(axis.max / axis.major).toBeGreaterThanOrEqual(2);
    }
  });
  it("interpolation, area and gradient helpers agree on a simple triangle", () => {
    const triangle: Point[] = [{ x: 0, y: 0 }, { x: 4, y: 8 }];
    expect(interpolate(triangle, 2)).toBe(4);
    expect(areaUnder(triangle, 0, 4)).toBe(16);
    expect(areaUnder(triangle, 2, 4)).toBe(12);
    expect(slopeBetween(triangle, 0, 4)).toBe(2);
    expect(firstXAt(triangle, 6)).toBe(3);
  });
});

describe("wording", () => {
  const texts = (task: GraphTask) => [task.title, task.context, task.prompt, task.figure.caption, task.figure.x.label, task.figure.y.label, task.figure.x.unit, task.figure.y.unit,
    ...(task.answer.type === "numeric" ? [...task.answer.question.working, task.answer.question.why, ...task.answer.menu] : [...task.answer.options, task.answer.why])];
  it("uses the platform's unit notation and British spelling", () => {
    const banned: [RegExp, string][] = [[/\bm\/s\b/, "m/s"], [/\^/, "caret"], [/->/, "arrow"], [/\bx ?10\b/, "x 10"], [/\bcolor(?!imeter)|\bcenter\b|\bliter\b|\bmeter\b|\bgray\b/i, "US spelling"], [/[a-z]\/[a-z]/i, "slash unit"], [/\b\d\s?\*\s?\d/, "asterisk"], [/ {2,}/, "double space"]];
    for (const { kind } of taskKinds) for (const seed of [1, 2, 3, 4, 5, 6]) {
      const task = generateTask(kind, seed);
      for (const text of texts(task)) for (const [pattern, name] of banned) expect(pattern.test(text), `${task.id} ${name}: ${text}`).toBe(false);
    }
  });
});

describe("progress", () => {
  it("counts answers per skill and never lets right exceed tried", () => {
    let record = emptyGraphRecord;
    record = recordGraphAnswer(record, "gradient", true);
    record = recordGraphAnswer(record, "gradient", false);
    record = recordGraphAnswer(record, "area", true);
    expect(record.skills).toEqual({ gradient: { tried: 2, right: 1 }, area: { tried: 1, right: 1 } });
    expect(emptyGraphRecord.skills).toEqual({});
    expect(normaliseGraphRecord(JSON.parse(JSON.stringify(record)))).toEqual(record);
  });
  it("repairs damaged records", () => {
    expect(normaliseGraphRecord(null)).toEqual(emptyGraphRecord);
    expect(normaliseGraphRecord("nonsense")).toEqual(emptyGraphRecord);
    expect(normaliseGraphRecord({ seed: -4, skills: { gradient: { tried: 2, right: 9 }, nonsense: { tried: 3, right: 1 }, area: { tried: 0, right: 0 }, read: { tried: "x" } } })).toEqual({ seed: 1, skills: { gradient: { tried: 2, right: 2 } } });
    expect(normaliseGraphRecord({ seed: 1234, skills: {} }).seed).toBe(1234);
  });
  it("picks a seed that differs from the current one", () => {
    expect(differentSeed(5, 5)).not.toBe(5);
    expect(differentSeed(99_998, 99_998)).not.toBe(99_998);
    expect(differentSeed(5, 9)).toBe(9);
  });
});
