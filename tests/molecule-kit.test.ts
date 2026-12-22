import { libraryEntries } from "@/lib/simulations/chemistry/library";
import { describe, expect, it } from "vitest";
import { addAtom, emptyStructure, fillHydrogens, formula, parseStructure, toMol, toXYZ, builderPresets, type Structure } from "@/lib/simulations/chemistry/builder";
import {
  challengeGroups, challenges, challengeTarget, reactionGroups, checkStructure, identify, isBalanced, knownMolecules, molarMass, molecule, parseAny, parseMol, parseXYZ,
  properties, reactions, sameMolecule, sideCounts, solves,
} from "@/lib/simulations/chemistry/kit";

const build = (steps: [string, number | null, 1 | 2 | 3][]): Structure => steps.reduce((s, [el, parent, order]) => addAtom(s, el, parent, order), emptyStructure);

describe("molar mass and properties", () => {
  it("computes water and ethanol", () => {
    expect(molarMass(molecule("Water").structure)).toBeCloseTo(18.015, 3);
    expect(molarMass(molecule("Ethanol").structure)).toBeCloseTo(46.069, 2);
  });
  it("returns null when an element weight is not on file or the molecule is empty", () => {
    expect(molarMass(emptyStructure)).toBeNull();
    expect(molarMass({ atoms: [{ id: 1, element: "Og", position: [0, 0, 0], charge: 0 }], bonds: [] })).toBeNull();
  });
  it("counts bonds by order", () => {
    expect(properties(molecule("Carbon dioxide").structure)).toMatchObject({ atoms: 3, bonds: 2, double: 2, single: 0, triple: 0, pieces: 1, charge: 0 });
    expect(properties(molecule("Nitrogen").structure).triple).toBe(1);
  });
});

describe("naming a built molecule", () => {
  it("recognises water however the atoms were added", () => {
    const a = build([["O", null, 1], ["H", 1, 1], ["H", 1, 1]]);
    const b = build([["H", null, 1], ["O", 1, 1], ["H", 2, 1]]);
    expect(identify(a)).toBe("Water");
    expect(identify(b)).toBe("Water");
  });
  it("tells ethanol from its isomer dimethyl ether (same formula, different bonds)", () => {
    const ethanol = fillHydrogens(build([["C", null, 1], ["C", 1, 1], ["O", 2, 1]]));
    const ether = fillHydrogens(build([["C", null, 1], ["O", 1, 1], ["C", 2, 1]]));
    expect(formula(ethanol)).toBe(formula(ether));
    expect(identify(ethanol)).toBe("Ethanol");
    expect(identify(ether)).toBe("Dimethyl ether");
    expect(identify(ether)).not.toBe(identify(ethanol));
  });
  it("distinguishes water from hydrogen peroxide and ignores the empty workspace", () => {
    expect(identify(molecule("Hydrogen peroxide").structure)).toBe("Hydrogen peroxide");
    expect(identify(emptyStructure)).toBeNull();
  });
  it("does not match a charged or wrongly bonded structure", () => {
    const ion = molecule("Water").structure;
    expect(identify({ ...ion, atoms: ion.atoms.map((a, i) => (i ? a : { ...a, charge: 1 })) })).toBeNull();
    expect(sameMolecule(molecule("Carbon dioxide").structure, build([["C", null, 1], ["O", 1, 1], ["O", 1, 1]]))).toBe(false);
  }, 60000);
  it("every known molecule is recognised as itself and is valence-complete", () => {
    for (const m of knownMolecules) {
      expect(identify(m.structure), m.name).toBe(m.name);
      expect(checkStructure(m.structure).ok, m.name).toBe(true);
    }
  }, 60000);
});

describe("check my molecule", () => {
  it("flags a lone oxygen and a missing bond", () => {
    const r = checkStructure(build([["O", null, 1]]));
    expect(r.ok).toBe(false);
    expect(r.items.some((i) => i.kind === "fix" && /needs 2 more bonds/.test(i.text))).toBe(true);
  });
  it("flags separate pieces and too many bonds", () => {
    expect(checkStructure(build([["H", null, 1], ["H", null, 1]])).items.some((i) => /2 separate pieces/.test(i.text))).toBe(true);
    const over = build([["O", null, 1], ["H", 1, 1], ["H", 1, 1], ["H", 1, 1]]);
    expect(checkStructure(over).items.some((i) => /too many bonds/.test(i.text))).toBe(true);
  });
  it("passes a finished molecule and rejects an empty workspace", () => {
    expect(checkStructure(molecule("Methane").structure).ok).toBe(true);
    expect(checkStructure(emptyStructure).ok).toBe(false);
  });
});

describe("challenges", () => {
  it("has unique ids and every target exists and is solvable by its own structure", () => {
    expect(new Set(challenges.map((c) => c.id)).size).toBe(challenges.length);
    for (const c of challenges) expect(solves(c, challengeTarget(c)), c.id).toBe(true);
  });
  it("accepts a correct build and rejects an unfinished or wrong one", () => {
    const water = challenges.find((c) => c.id === "water")!;
    expect(solves(water, build([["O", null, 1], ["H", 1, 1], ["H", 1, 1]]))).toBe(true);
    expect(solves(water, build([["O", null, 1], ["H", 1, 1]]))).toBe(false);
    expect(solves(water, build([["C", null, 1]]))).toBe(false);
  });
  it("needs the right bond order for carbon dioxide", () => {
    const co2 = challenges.find((c) => c.id === "co2")!;
    expect(solves(co2, build([["C", null, 2], ["O", 1, 2], ["O", 1, 2]]))).toBe(true);
    expect(solves(co2, build([["C", null, 1], ["O", 1, 1], ["O", 1, 1]]))).toBe(false);
  });
});

describe("reactions", () => {
  it("every equation conserves each kind of atom", () => {
    for (const r of reactions) expect(isBalanced(r), r.name).toBe(true);
  });
  it("counts atoms on each side", () => {
    const burn = reactions.find((r) => r.id === "methane")!;
    expect(sideCounts(burn.reactants)).toEqual({ C: 1, H: 4, O: 4 });
    expect(sideCounts(burn.products)).toEqual({ C: 1, O: 4, H: 4 });
  });
  it("catches an unbalanced equation", () => {
    expect(isBalanced({ id: "x", name: "x", group: "g", note: "", reactants: [[1, "Hydrogen"], [1, "Oxygen"]], products: [[1, "Water"]] })).toBe(false);
  });
});

describe("importing XYZ and MOL", () => {
  it("round-trips MOL for a molecule with a double bond", () => {
    const original = molecule("Ethene").structure;
    const back = parseMol(toMol(original));
    expect(back.atoms).toHaveLength(original.atoms.length);
    expect(back.bonds.map((b) => b.order).sort()).toEqual(original.bonds.map((b) => b.order).sort());
    expect(identify(back)).toBe("Ethene");
  });
  it("round-trips XYZ and rebuilds single bonds from distances", () => {
    const back = parseXYZ(toXYZ(molecule("Water").structure));
    expect(formula(back)).toBe("H2O");
    expect(back.bonds).toHaveLength(2);
    expect(identify(back)).toBe("Water");
  });
  it("keeps charges from MOL", () => {
    const ion: Structure = { atoms: [{ id: 1, element: "N", position: [0, 0, 0], charge: 1 }], bonds: [] };
    expect(parseMol(toMol(ion)).atoms[0].charge).toBe(1);
  });
  it("rejects bad files with a clear message", () => {
    expect(() => parseXYZ("hello")).toThrow(/XYZ/);
    expect(() => parseXYZ("2\nx\nH 0 0 0")).toThrow(/fewer atoms/);
    expect(() => parseXYZ("1\nx\nZz 0 0 0")).toThrow(/Unknown element/);
    expect(() => parseMol("nope")).toThrow(/MOL/);
  });
  it("picks the parser from the file name, falling back to JSON", () => {
    const json = JSON.stringify({ version: 1, ...molecule("Water").structure });
    const parseJson = parseStructure;
    expect(formula(parseAny(json, "water.json", parseJson))).toBe("H2O");
    expect(formula(parseAny(toXYZ(molecule("Methane").structure), "m.xyz", parseJson))).toBe("CH4");
    expect(formula(parseAny(toMol(molecule("Methane").structure), "m.mol", parseJson))).toBe("CH4");
  });
  it("builder presets survive a JSON round trip", () => {
    for (const p of builderPresets) expect(identify(parseStructure(JSON.stringify(p.structure))), p.name).toBe(p.name);
  });
});

import { MAX_SAVED, readSaved, withRenamed, withSaved, withoutSaved, type SavedMolecule } from "@/lib/app/myMolecules";

describe("my molecules", () => {
  const water = molecule("Water").structure;
  it("adds newest first, names blank ones, and trims long names", () => {
    const a = withSaved([], "  Water  ", water, "1", "t")!;
    expect(a[0].name).toBe("Water");
    const b = withSaved(a, "   ", water, "2", "t")!;
    expect(b.map((m) => m.id)).toEqual(["2", "1"]);
    expect(b[0].name).toBe("My molecule");
    expect(withSaved([], "x".repeat(200), water, "3", "t")![0].name).toHaveLength(60);
  });
  it("refuses to go over the limit", () => {
    const full: SavedMolecule[] = Array.from({ length: MAX_SAVED }, (_, i) => ({ id: String(i), name: "m", structure: water, at: "" }));
    expect(withSaved(full, "one more", water, "x", "t")).toBeNull();
  });
  it("renames and deletes by id", () => {
    const list = withSaved(withSaved([], "A", water, "1", "t")!, "B", water, "2", "t")!;
    expect(withRenamed(list, "1", "Alpha").find((m) => m.id === "1")!.name).toBe("Alpha");
    expect(withRenamed(list, "1", "  ").find((m) => m.id === "1")!.name).toBe("A");
    expect(withoutSaved(list, "2").map((m) => m.id)).toEqual(["1"]);
  });
  it("survives storage round trip and ignores damaged entries", () => {
    const list = withSaved([], "Water", water, "1", "t")!;
    const back = readSaved(JSON.stringify(list));
    expect(back).toHaveLength(1);
    expect(identify(back[0].structure)).toBe("Water");
    expect(readSaved("not json")).toEqual([]);
    expect(readSaved(JSON.stringify([{ id: "1", name: "bad", structure: { atoms: "no" } }, ...list]))).toHaveLength(1);
    expect(readSaved(null)).toEqual([]);
  });
});

import { ROUND_LENGTH, makeQuestion, quizModes, quizPool, shuffle } from "@/lib/simulations/chemistry/quiz";

describe("element quiz", () => {
  const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  it("always gives four distinct options that include the answer, in every mode", () => {
    const random = seeded(7);
    for (const { id } of quizModes) for (let i = 0; i < 200; i++) {
      const q = makeQuestion(id, random);
      expect(q.options, q.prompt).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.options).toContain(q.answer);
    }
  });
  it("asks about elements that really exist with the right answers", () => {
    const q = makeQuestion("number-symbol", () => 0);
    const el = quizPool[0];
    expect(q.prompt).toContain(`atomic number ${el.number}`);
    expect(q.answer).toBe(el.symbol);
    expect(makeQuestion("symbol-name", () => 0).answer).toBe(el.name);
  });
  it("shuffles without losing or adding items", () => {
    expect(shuffle([1, 2, 3, 4, 5], seeded(3)).sort()).toEqual([1, 2, 3, 4, 5]);
  });
});

describe("challenges and reactions", () => {
  it("has one challenge per library molecule plus the 60 originals, and 110 reactions, with unique ids", () => {
    expect(challenges).toHaveLength(60 + libraryEntries.length);
    expect(reactions).toHaveLength(110);
    expect(new Set(challenges.map((c) => c.id)).size).toBe(challenges.length);
    expect(new Set(reactions.map((r) => r.id)).size).toBe(110);
  });
  it("every challenge target is a valence-complete molecule, solvable by itself, and no two targets are the same molecule", () => {
    for (const c of challenges) {
      const target = challengeTarget(c);
      expect(checkStructure(target).ok, c.title).toBe(true);
      expect(solves(c, target), c.title).toBe(true);
      expect(c.task.length, c.title).toBeGreaterThan(15);
      expect(c.hint.length, c.title).toBeGreaterThan(8);
    }
    for (let i = 0; i < challenges.length; i++) for (let j = i + 1; j < challenges.length; j++)
      expect(sameMolecule(challengeTarget(challenges[i]), challengeTarget(challenges[j])), `${challenges[i].title} = ${challenges[j].title}`).toBe(false);
  });
  it("a challenge is not solved by a different molecule with the same atoms", () => {
    const butane = challenges.find((c) => c.title.includes("butane") && !c.title.includes("iso"))!;
    const iso = challenges.find((c) => c.title.includes("isobutane"))!;
    expect(solves(butane, challengeTarget(iso))).toBe(false);
    expect(solves(iso, challengeTarget(butane))).toBe(false);
  });
  it("groups every challenge and reaction", () => {
    expect(challengeGroups.length).toBeGreaterThan(5);
    expect(reactionGroups.length).toBeGreaterThan(3);
    for (const c of challenges) expect(challengeGroups).toContain(c.group);
  });
  it("every reaction uses molecules the kit knows, conserves atoms, and has a note", () => {
    const names = new Set(knownMolecules.map((m) => m.key));
    for (const r of reactions) {
      for (const [n, key] of [...r.reactants, ...r.products]) { expect(names.has(key), `${r.id}: ${key}`).toBe(true); expect(n).toBeGreaterThan(0); }
      expect(isBalanced(r), r.name).toBe(true);
      expect(r.note.length, r.id).toBeGreaterThan(20);
    }
  });
  it("recognises the new molecules by name when built", () => {
    for (const m of knownMolecules) expect(identify(m.structure), m.name).toBe(m.name);
    expect(knownMolecules.length).toBeGreaterThanOrEqual(60);
  });
});

describe("60-question quiz round", () => {
  it("is 60 questions long and the pool is big enough to never repeat an element", () => {
    expect(ROUND_LENGTH).toBe(60);
    expect(quizPool.length).toBeGreaterThanOrEqual(60);
    let seed = 11; const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const used = new Set<string>();
    for (let i = 0; i < ROUND_LENGTH; i++) { const q = makeQuestion("symbol-name", random, used); expect(used.has(q.symbol), `repeat at ${i}`).toBe(false); used.add(q.symbol); }
    expect(used.size).toBe(60);
  });
});

describe("imports of oversized files", () => {
  it("rejects an XYZ or MOL file over the atom limit straight away, without comparing every pair of atoms", () => {
    const n = 20000;
    const xyz = `${n}\nx\n` + Array.from({ length: n }, (_, i) => `C ${i % 100} ${Math.floor(i / 100)} 0`).join("\n");
    const start = Date.now();
    expect(() => parseXYZ(xyz)).toThrow(/Too many atoms/);
    expect(() => parseMol("x\n\n\n999  0  0  0  0  0            999 V2000\n")).toThrow(/Too many atoms/);
    expect(Date.now() - start).toBeLessThan(1000);
  });
});
