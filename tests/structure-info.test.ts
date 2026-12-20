import { describe, expect, it } from "vitest";
import { knownMolecules } from "@/lib/simulations/chemistry/kit";
import { moleculeFacts } from "@/lib/simulations/chemistry/facts";
import { moleculeIndex } from "@/lib/simulations/chemistry/moleculeIndex";
import { structureInfo } from "@/lib/simulations/chemistry/structureInfo";

const info = (name: string) => structureInfo(knownMolecules.find((m) => m.name === name)!.structure, name);

describe("facts for every library molecule", () => {
  it("has a real fact for every molecule that opens as a plain 3D structure", () => {
    const plain = moleculeIndex().filter((e) => e.href.includes("#library=")).map((e) => e.key);
    expect(plain.length).toBeGreaterThan(300);
    for (const m of knownMolecules) {
      if (!plain.includes(m.key)) continue;
      expect(m.fact, m.name).toBeTruthy();
      expect(m.fact!.length, m.name).toBeGreaterThan(40);
    }
  }, 60000);
  it("has no facts for names that do not exist", () => {
    for (const name of Object.keys(moleculeFacts)) expect(knownMolecules.some((m) => m.name === name), name).toBe(true);
  });
  it("never uses the same sentence for two molecules", () => {
    const seen = new Map<string, string>();
    for (const [name, text] of Object.entries(moleculeFacts)) { expect(seen.get(text), `${name} repeats ${seen.get(text)}`).toBeUndefined(); seen.set(text, name); }
  });
});

describe("structure info", () => {
  it("recognises functional groups", () => {
    expect(info("Ethanol").groups).toContain("alcohol or phenol (–OH)");
    expect(info("Acetone").groups).toContain("ketone (C=O between two carbons)");
    expect(info("Acetaldehyde").groups).toContain("aldehyde (–CHO)");
    expect(info("Acetic acid").groups).toContain("carboxylic acid (–COOH)");
    expect(info("Ethyl acetate").groups).toContain("ester (–COO–)");
    expect(info("Diethyl ether").groups).toContain("ether (C–O–C)");
    expect(info("Acetamide").groups).toContain("amide (–CONH–)");
    expect(info("Acetonitrile").groups).toContain("nitrile (–C≡N)");
    expect(info("Methylamine").groups).toContain("amine (–N)");
    expect(info("Ethene").groups).toContain("double bond (C=C)");
    expect(info("Acetylene").groups).toContain("triple bond (C≡C)");
    expect(info("Dimethyl sulfide").groups).toContain("sulfide (C–S–C)");
    expect(info("Methanethiol").groups).toContain("thiol (–SH)");
    expect(info("Chloroform").groups.join()).toContain("chlorine");
    expect(info("Propane").groups).toEqual([]);
  });
  it("counts rings and unsaturation", () => {
    expect(info("Benzene")).toMatchObject({ rings: 1, unsaturation: 4 });
    expect(info("Cyclohexane")).toMatchObject({ rings: 1, unsaturation: 1 });
    expect(info("Naphthalene")).toMatchObject({ rings: 2, unsaturation: 7 });
    expect(info("Propane")).toMatchObject({ rings: 0, unsaturation: 0 });
    expect(info("Acetylene").unsaturation).toBe(2);
    expect(info("Water").unsaturation).toBeNull();
  });
  it("reports mass percentages that add up and lists isomers", () => {
    const water = info("Water");
    expect(water.composition.reduce((n, c) => n + c.percent, 0)).toBeCloseTo(100, 5);
    expect(info("Dimethyl ether").isomers).toContain("Ethanol");
    expect(info("Ethanol").isomers).toContain("Dimethyl ether");
  });
});
