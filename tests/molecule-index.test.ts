import { describe, expect, it } from "vitest";
import { moleculeGroups, moleculeIndex } from "@/lib/simulations/chemistry/moleculeIndex";
import { knownMolecules } from "@/lib/simulations/chemistry/kit";
import { moleculeReferences } from "@/lib/seo/molecules";

describe("molecule index", () => {
  const entries = moleculeIndex();
  it("lists every library molecule and every chart molecule exactly once", () => {
    expect(new Set(entries.map((e) => e.id)).size).toBe(entries.length);
    for (const m of knownMolecules) expect(entries.some((e) => e.key === m.key), m.name).toBe(true);
    for (const r of moleculeReferences) expect(entries.some((e) => e.href.endsWith(`molecule=${r.slug}`)), r.name).toBe(true);
  });
  it("includes the crystal structures the 3D page used to offer in its picker", () => {
    expect(entries.filter((e) => e.group === "Solids and crystals").length).toBeGreaterThan(0);
    expect(entries.find((e) => e.group === "Solids and crystals")!.href).toContain("#solid=");
  });
  it("sends every molecule to the 3D page, and library-only molecules by name", () => {
    for (const e of entries) expect(e.href.startsWith("/en/simulations/molecular-geometry-3d#"), e.name).toBe(true);
    const caffeine = entries.find((e) => e.key === "Caffeine")!;
    expect(caffeine.href).toBe("/en/simulations/molecular-geometry-3d#library=Caffeine");
    const water = entries.find((e) => e.key === "Water")!;
    expect(water.href).toContain("#molecule=");
  });
  it("finds molecules by name, alias or formula", () => {
    const find = (q: string) => entries.filter((e) => e.search.includes(q.toLowerCase().replace(/[^a-z0-9]+/g, "")));
    expect(find("1-butene").some((e) => e.name === "But-1-ene")).toBe(true);
    expect(find("C3H8").some((e) => e.name === "Propane")).toBe(true);
    expect(moleculeGroups()[0]).toBe("Starters");
  });
});
