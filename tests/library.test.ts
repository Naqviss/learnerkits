import { describe, expect, it } from "vitest";
import { formula } from "@/lib/simulations/chemistry/builder";
import { checkStructure, identify, knownMolecules, reactions, sameMolecule } from "@/lib/simulations/chemistry/kit";
import { fromSmiles, libraryEntries, molecularAliases } from "@/lib/simulations/chemistry/library";
import { balancingReactions, isBalancedWith, isLowestTerms } from "@/lib/simulations/chemistry/practice";

describe("molecule library", () => {
  it("has 220+ entries, each with the stated formula and every atom's usual bonds", () => {
    expect(libraryEntries.length).toBeGreaterThanOrEqual(220);
    for (const e of libraryEntries) {
      const s = fromSmiles(e.smiles);
      expect(formula(s), e.name).toBe(e.formula);
      expect(checkStructure(s).ok, e.name).toBe(true);
    }
  });
  it("has unique names and no two molecules with the same connectivity", () => {
    expect(new Set(knownMolecules.map((m) => m.name)).size).toBe(knownMolecules.length);
    for (let i = 0; i < knownMolecules.length; i++) for (let j = i + 1; j < knownMolecules.length; j++)
      expect(sameMolecule(knownMolecules[i].structure, knownMolecules[j].structure), `${knownMolecules[i].name} / ${knownMolecules[j].name}`).toBe(false);
  });
  it("recognises each library molecule by name", () => {
    for (const e of libraryEntries) expect(identify(fromSmiles(e.smiles)), e.name).toBe(e.name);
  });
  it("treats both Kekulé drawings of an aromatic ring as the same molecule", () => {
    expect(sameMolecule(fromSmiles("CC1=CC=CC=C1C"), fromSmiles("CC1=C(C)C=CC=C1"))).toBe(true);
    expect(sameMolecule(fromSmiles("OC1=C(O)C=CC=C1"), fromSmiles("OC1=CC=CC=C1O"))).toBe(true);
    expect(sameMolecule(fromSmiles("CC1=CC=CC=C1C"), fromSmiles("CC1=CC(C)=CC=C1"))).toBe(false);
    expect(sameMolecule(fromSmiles("C1=CC=CCC1"), fromSmiles("C1CCCCC1"))).toBe(false);
  });
  it("aliases point at real molecules", () => {
    for (const name of Object.keys(molecularAliases)) expect(knownMolecules.some((m) => m.name === name), name).toBe(true);
  });
});

describe("the 50 extra equations", () => {
  const extra = reactions.slice(60);
  it("are 50, atom-balanced, in lowest terms and need real coefficients", () => {
    expect(extra).toHaveLength(50);
    for (const r of extra) {
      const co = [...r.reactants, ...r.products].map(([c]) => c);
      expect(isBalancedWith(r, co), r.id).toBe(true);
      expect(isLowestTerms(co), r.id).toBe(true);
      expect(balancingReactions, r.id).toContain(r);
      expect(r.note.length, r.id).toBeGreaterThan(20);
    }
  });
});
