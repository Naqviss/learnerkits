import { describe, expect, it } from "vitest";
import { checkNumeric, displayAnswer, formatValue, mentions, parseNumber, relabelOptions, shuffleMcq, sigFigs, suggestPoints, unitOptions } from "@/lib/content/check";
import type { McqQuestion, NumericQuestion, ShortQuestion } from "@/lib/content/types";

const near = (actual: number | null, expected: number) => expect(Math.abs((actual as number) - expected) / Math.abs(expected)).toBeLessThan(1e-9);
const numeric = (over: Partial<NumericQuestion> = {}): NumericQuestion => ({ id: "x-01", type: "numeric", q: "q", marks: 2, difficulty: 2, why: "w", answer: 0.25, unit: "mol", working: ["a", "b"], ...over });

describe("parseNumber", () => {
  it("reads plain, scientific and typed-out powers of ten", () => {
    expect(parseNumber("0.25")).toBe(0.25);
    expect(parseNumber(" .5 ")).toBe(0.5);
    expect(parseNumber("1e23")).toBe(1e23);
    near(parseNumber("1.2e-3"), 0.0012);
    near(parseNumber("1.2 × 10²³"), 1.2e23);
    near(parseNumber("1.2 x 10^23"), 1.2e23);
    near(parseNumber("6.02*10^23"), 6.02e23);
    near(parseNumber("1 × 10⁻¹⁴"), 1e-14);
    expect(parseNumber("−2.5")).toBe(-2.5);
  });
  it("reads thousands separators and comma decimals", () => {
    expect(parseNumber("1,000")).toBe(1000);
    expect(parseNumber("0,25")).toBe(0.25);
  });
  it("rejects anything that is not clearly a number", () => {
    for (const text of ["", "abc", "0.25 mol", "1/4", "1.2.3", "e5"]) expect(parseNumber(text), text).toBeNull();
  });
});

describe("sigFigs", () => {
  it("counts significant figures in typed answers", () => {
    expect(sigFigs("0.0250")).toBe(3);
    expect(sigFigs("12.50")).toBe(4);
    expect(sigFigs("1.2e23")).toBe(2);
    expect(sigFigs("250")).toBeNull();
  });
});

describe("formatValue", () => {
  it("writes numbers as a mark scheme would", () => {
    expect(formatValue(0.25)).toBe("0.25");
    expect(formatValue(12.5)).toBe("12.5");
    expect(formatValue(6.02e23)).toBe("6.02 × 10²³");
    expect(formatValue(1e-14)).toBe("1 × 10⁻¹⁴");
    expect(formatValue(0)).toBe("0");
  });
  it("round-trips through parseNumber", () => {
    for (const value of [0.25, 6.02e23, 1e-14, 96500, 2.5e5]) near(parseNumber(formatValue(value)), value);
  });
});

describe("checkNumeric", () => {
  it("gives full marks for the right number and unit", () => {
    const result = checkNumeric(numeric(), "0.25", "mol");
    expect(result).toMatchObject({ valueOk: true, unitOk: true, correct: true, score: 2 });
  });
  it("accepts any answer inside the tolerance and nothing outside it", () => {
    expect(checkNumeric(numeric({ tolerance: 0.02 }), "0.254", "mol").correct).toBe(true);
    expect(checkNumeric(numeric({ tolerance: 0.02 }), "0.26", "mol").correct).toBe(false);
    expect(checkNumeric(numeric(), "0.5", "mol").score).toBe(0);
  });
  it("takes one mark off for a missing or wrong unit, never going below zero", () => {
    expect(checkNumeric(numeric(), "0.25", "g")).toMatchObject({ valueOk: true, unitOk: false, correct: false, score: 1 });
    expect(checkNumeric(numeric(), "0.25", "").score).toBe(1);
    expect(checkNumeric(numeric({ marks: 1 }), "0.25", "g").score).toBe(0);
  });
  it("accepts every listed alternative unit and ignores spacing and case", () => {
    const question = numeric({ answer: 2, unit: "mol dm⁻³", units: ["M"] });
    expect(checkNumeric(question, "2", "moldm⁻³").correct).toBe(true);
    expect(checkNumeric(question, "2", "m").correct).toBe(true);
  });
  it("does not need a unit when the question has none", () => {
    expect(checkNumeric(numeric({ unit: undefined, answer: 7 }), "7", "").correct).toBe(true);
  });
  it("explains a non-number and awards nothing", () => {
    const result = checkNumeric(numeric(), "about a quarter", "mol");
    expect(result.parsed).toBeNull();
    expect(result.score).toBe(0);
    expect(result.notes[0]).toMatch(/not a number/);
  });
  it("accepts scientific notation for large and small answers", () => {
    expect(checkNumeric(numeric({ answer: 1.2e23, unit: undefined }), "1.2 × 10²³", "").correct).toBe(true);
    expect(checkNumeric(numeric({ answer: 1e-14, unit: undefined }), "1e-14", "").correct).toBe(true);
  });
  it("reminds about significant figures only when the student gave a different number of them", () => {
    const question = numeric({ answer: 0.0250, sf: 3 });
    expect(checkNumeric(question, "0.025", "mol").notes.join(" ")).toMatch(/3 significant figures/);
    expect(checkNumeric(question, "0.0250", "mol").notes).toEqual([]);
  });
  it("offers the right unit in the answer box", () => {
    expect(unitOptions({ unit: "mol dm⁻³ min⁻¹" })).toContain("mol dm⁻³ min⁻¹");
    expect(unitOptions({ unit: "g" }).filter((unit) => unit === "g")).toHaveLength(1);
  });
});

describe("short answers", () => {
  const question: ShortQuestion = { id: "x-02", type: "short", q: "q", marks: 2, difficulty: 2, why: "w", model: "m", points: [{ text: "strong attraction", any: ["attraction", "attract"] }, { text: "between ions", any: ["ions"] }, { text: "no keywords given" }] };
  it("pre-ticks only the points whose keywords appear", () => {
    expect(suggestPoints(question, "There is a strong ATTRACTION")).toEqual([true, false, false]);
    expect(suggestPoints(question, "")).toEqual([false, false, false]);
  });
});

describe("shuffleMcq", () => {
  const question: McqQuestion = { id: "x-03", type: "mcq", q: "q", marks: 1, difficulty: 1, why: "w", options: ["a", "b", "c", "d"], answer: 2 };
  it("keeps the right answer pointing at the right option for every order", () => {
    for (let seed = 0; seed < 200; seed++) {
      let state = seed + 1;
      const random = () => { state = (state * 16807) % 2147483647; return state / 2147483647; };
      const shuffled = shuffleMcq(question, random);
      expect([...shuffled.options].sort()).toEqual(["a", "b", "c", "d"]);
      expect(shuffled.options[shuffled.answer]).toBe("c");
    }
  });
});

describe("relabelOptions", () => {
  // order[newPosition] = original index: the authored first option now sits in position C, and so on.
  const order = [2, 0, 3, 1];
  it("turns the author's positions into the letters the student sees", () => {
    expect(relabelOptions("The first option reverses the order.", order)).toBe("Option B reverses the order.");
    expect(relabelOptions("That rules out the second option, and the last option.", order)).toBe("That rules out option D, and option C.");
    expect(relabelOptions("The third option is wrong; the fourth option is too.", order)).toBe("Option A is wrong; option C is too.");
    expect(relabelOptions("Students pick the first answer or the last choice.", order)).toBe("Students pick answer B or choice C.");
  });
  it("leaves text without a position alone", () => {
    expect(relabelOptions("Only the first reaction is exothermic.", order)).toBe("Only the first reaction is exothermic.");
  });
  it("points at the same option text after any shuffle", () => {
    const question: McqQuestion = { id: "x-04", type: "mcq", q: "q", marks: 1, difficulty: 1, why: "w", options: ["alpha", "beta", "gamma", "delta"], answer: 3 };
    for (let seed = 1; seed < 100; seed++) {
      let state = seed;
      const random = () => { state = (state * 16807) % 2147483647; return state / 2147483647; };
      const { options, order } = shuffleMcq(question, random);
      const letter = relabelOptions("the second option", order).slice(-1);
      expect(options["ABCD".indexOf(letter)]).toBe("beta");
    }
  });
});

describe("mentions", () => {
  it("matches short words only as whole words", () => {
    expect(mentions("the empirical formula is HO", "ho")).toBe(true);
    expect(mentions("they show how it works", "ho")).toBe(false);
    expect(mentions("the indicator turns red", "red")).toBe(true);
    expect(mentions("the metal is reduced", "red")).toBe(false);
    expect(mentions("a pair of electrons", "air")).toBe(false);
    expect(mentions("the ions attract", "ion")).toBe(true);
  });
  it("keeps stems and formulae as plain text matches", () => {
    expect(mentions("there is a strong attraction", "attract")).toBe(true);
    expect(mentions("carbon dioxide, CO₂, is released", "co₂")).toBe(true);
    expect(mentions("H⁺ ions are produced", "h⁺")).toBe(true);
    expect(mentions("Ag+(aq) reacts", "ag+(aq)")).toBe(true);
  });
  it("does not find a number inside a longer number", () => {
    expect(mentions("an angle of 120 degrees", "90")).toBe(false);
    expect(mentions("bond angles of 90 and 120", "90")).toBe(true);
    expect(mentions("1180 kJ", "180")).toBe(false);
    expect(mentions("pH 2.9 at the start", "2.9")).toBe(true);
    expect(mentions("pH 12.9", "2.9")).toBe(false);
  });
});

describe("mentions with typed formulae", () => {
  it("matches formulae however they were typed", () => {
    expect(mentions("it forms Al2(SO4)3", "al₂(so₄)₃")).toBe(true);
    expect(mentions("Ba2+ and SO42- ions", "ba²⁺")).toBe(true);
    expect(mentions("barium sulfate, BaSO4, is formed", "baso₄")).toBe(true);
    expect(mentions("2H+ + CO32-", "2h⁺")).toBe(true);
    expect(mentions("from -1 to 0", "−1")).toBe(true);
  });
});

describe("displayAnswer", () => {
  it("shows the key to the question's significant figures", () => {
    expect(displayAnswer({ answer: 1.380952380952381, sf: 2 })).toBe("1.4");
    expect(displayAnswer({ answer: 57.266, sf: undefined })).toBe("57.27");
    expect(displayAnswer({ answer: 6.043781726e23, sf: 3 })).toBe("6.04 × 10²³");
    expect(displayAnswer({ answer: 0.25, sf: undefined })).toBe("0.25");
  });
});
