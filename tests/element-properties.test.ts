import { describe, expect, it } from "vitest";
import { elements } from "@/lib/simulations/chemistry/elements";
import { elementProperties } from "@/lib/simulations/chemistry/elementProperties";

describe("element reference values", () => {
  it("has a row for each of the first 103 elements and nothing unknown", () => {
    for (const e of elements.slice(0, 103)) expect(elementProperties[e.symbol], e.symbol).toBeDefined();
    for (const symbol of Object.keys(elementProperties)) expect(elements.some((e) => e.symbol === symbol), symbol).toBe(true);
  });
  it("keeps the well-known extremes and trends", () => {
    const en = (s: string) => elementProperties[s].electronegativity!;
    const ie = (s: string) => elementProperties[s].ionization!;
    const r = (s: string) => elementProperties[s].radius!;
    expect(en("F")).toBe(3.98);
    expect(Math.max(...Object.values(elementProperties).map((p) => p.electronegativity ?? 0))).toBe(3.98);
    expect(ie("He")).toBeGreaterThan(Math.max(...Object.entries(elementProperties).filter(([s]) => s !== "He").map(([, p]) => p.ionization ?? 0)));
    expect(en("O")).toBeGreaterThan(en("N")); expect(en("N")).toBeGreaterThan(en("C"));
    expect(en("Li")).toBeGreaterThan(en("Na")); expect(en("Na")).toBeGreaterThan(en("K"));
    expect(ie("Li")).toBeGreaterThan(ie("Na")); expect(ie("Na")).toBeGreaterThan(ie("K")); expect(ie("K")).toBeGreaterThan(ie("Cs"));
    expect(r("Li")).toBeLessThan(r("Na")); expect(r("Na")).toBeLessThan(r("K")); expect(r("F")).toBeLessThan(r("Cl"));
    expect(r("C")).toBeLessThan(r("B"));
    // First ionization energy rises across period 2 apart from the usual B and O dips.
    expect(ie("Ne")).toBeGreaterThan(ie("F")); expect(ie("N")).toBeGreaterThan(ie("O"));
  });
  it("lists the usual oxidation states for familiar elements", () => {
    expect(elementProperties.Na.oxidation).toEqual(["+1"]);
    expect(elementProperties.O.oxidation).toContain("−2");
    expect(elementProperties.Fe.oxidation).toEqual(["+2", "+3"]);
    expect(elementProperties.Cl.oxidation).toContain("+7");
    expect(elementProperties.Ne.oxidation).toEqual(["0"]);
  });
  it("uses a real minus sign for negative states, so they read cleanly", () => {
    for (const p of Object.values(elementProperties)) for (const o of p.oxidation) expect(o).toMatch(/^([−+]\d|0)$/);
  });
});
