import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readyPackages, readyPackagesFor, readyToStudyPackage, type ReadyPackage } from "@/lib/study/packageCatalog";
import {
  cleanConceptIds, packageSlugPattern, packageSyllabus, removePackage, savePackage, tidyPackage, withoutPackage, withPackage, type StudyPackage,
} from "@/lib/study/packages";
import {
  conceptIndex, draftProblem, filterConcepts, groupByUnit, makePackageId, newCustomPackage, orderPicks, unitNames,
} from "@/lib/study/packageBuilder";
import { packageSize, packageTier } from "@/lib/study/pricing";
import { conceptMeta, subjectOfConcept } from "@/lib/content/concepts";
import { conceptsOf, leavesOf, studySyllabi } from "@/lib/content/syllabus";
import type { StudySubject } from "@/lib/content/types";

const manifestIds = (subject: StudySubject): Set<string> =>
  new Set((JSON.parse(readFileSync(join(__dirname, "..", "content", subject, "manifest.json"), "utf8")) as { concepts: { id: string }[] }).concepts.map((concept) => concept.id));
const manifests: Record<StudySubject, Set<string>> = { chemistry: manifestIds("chemistry"), physics: manifestIds("physics") };

describe("the ready-made package catalog", () => {
  it("has at least four packages for Chemistry and for Physics", () => {
    expect(readyPackagesFor("chemistry").length).toBeGreaterThanOrEqual(4);
    expect(readyPackagesFor("physics").length).toBeGreaterThanOrEqual(4);
  });
  it("every package id is unique and a valid package slug", () => {
    const ids = readyPackages.map((pack) => pack.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(packageSlugPattern);
  });
  it("every package name is unique", () => {
    const names = readyPackages.map((pack) => pack.name.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
  });
  for (const pack of readyPackages) describe(pack.name, () => {
    it("is not empty and repeats no topic", () => {
      expect(pack.topics.length).toBeGreaterThan(0);
      const ids = pack.topics.map((topic) => topic.id);
      expect(new Set(ids).size).toBe(ids.length);
    });
    it("lists only topics of its own subject that exist in that subject's manifest", () => {
      for (const topic of pack.topics) {
        expect(manifests[pack.subject].has(topic.id), `${pack.id}: ${topic.id} is not in content/${pack.subject}/manifest.json`).toBe(true);
        expect(subjectOfConcept(topic.id)).toBe(pack.subject);
        expect(topic.id in conceptMeta).toBe(true);
      }
    });
    it("names only topics that are in a real syllabus tree of its subject", () => {
      const inTrees = new Set(studySyllabi[pack.subject].flatMap((syllabus) => conceptsOf(syllabus)));
      for (const topic of pack.topics) expect(inTrees.has(topic.id), `${pack.id}: ${topic.id} is in no ${pack.subject} syllabus tree`).toBe(true);
    });
    it("has a paragraph, a reader and a real reason for every topic", () => {
      expect(pack.description.length).toBeGreaterThan(120);
      expect(pack.forWho.length).toBeGreaterThan(10);
      for (const topic of pack.topics) expect(topic.why.trim().split(/\s+/).length, `${pack.id}: ${topic.id}`).toBeGreaterThanOrEqual(8);
    });
    it("gives each topic its own reason", () => {
      const reasons = pack.topics.map((topic) => topic.why);
      expect(new Set(reasons).size).toBe(reasons.length);
    });
    it("fits one of the three priced sizes", () => {
      expect(packageTier(pack.topics.length)).not.toBeNull();
    });
    it("becomes a valid study package that can be studied as a syllabus", () => {
      const study = readyToStudyPackage(pack, new Date("2026-12-26T10:00:00Z"));
      expect(tidyPackage(study).ok).toBe(true);
      const syllabus = packageSyllabus(study);
      expect(syllabus.subject).toBe(pack.subject);
      expect(conceptsOf(syllabus)).toEqual(pack.topics.map((topic) => topic.id));
      expect(leavesOf(syllabus)).toHaveLength(pack.topics.length);
    });
  });
  it("covers a spread of package sizes, so the price tiers are all used", () => {
    expect(new Set(readyPackages.map((pack) => packageSize(pack.topics.length))).size).toBeGreaterThanOrEqual(2);
  });
  it("no ready-made description claims an exam board or a university endorses it", () => {
    for (const pack of readyPackages) expect(`${pack.description} ${pack.forWho}`).not.toMatch(/endorse|official|approved|accredited|guarantee/i);
  });
});

describe("cleanConceptIds with a subject", () => {
  it("keeps the old behaviour without a subject: real ids only, no repeats", () => {
    expect(cleanConceptIds(["atomic-structure", "atomic-structure", "nope", "phy-power"])).toEqual(["atomic-structure", "phy-power"]);
  });
  it("drops topics of the other subject when given one", () => {
    expect(cleanConceptIds(["atomic-structure", "phy-power"], "physics")).toEqual(["phy-power"]);
    expect(cleanConceptIds(["atomic-structure", "phy-power"], "chemistry")).toEqual(["atomic-structure"]);
  });
  it("rejects names that only exist on every object", () => {
    expect(cleanConceptIds(["constructor", "toString", "__proto__"])).toEqual([]);
  });
});

describe("packageSyllabus", () => {
  const base: StudyPackage = { id: "p-1", name: "Mine", subject: "physics", conceptIds: ["phy-power", "atomic-structure", "phy-density"], custom: true, createdAt: "2026-12-26T00:00:00Z" };
  it("uses the package's own subject and drops topics from the other one", () => {
    const syllabus = packageSyllabus(base);
    expect(syllabus.subject).toBe("physics");
    expect(conceptsOf(syllabus)).toEqual(["phy-power", "phy-density"]);
    expect(syllabus).toMatchObject({ id: "package-p-1", board: "none", level: "package", title: "Mine" });
  });
  it("a Chemistry package is unchanged", () => {
    const syllabus = packageSyllabus({ ...base, id: "c", subject: "chemistry", conceptIds: ["atomic-structure", "mole-and-mass"] });
    expect(syllabus.subject).toBe("chemistry");
    expect(conceptsOf(syllabus)).toEqual(["atomic-structure", "mole-and-mass"]);
  });
  it("treats an old record with no usable subject as Chemistry", () => {
    const old = { ...base, subject: undefined as unknown as StudySubject, conceptIds: ["atomic-structure", "phy-power"] };
    const syllabus = packageSyllabus(old);
    expect(syllabus.subject).toBe("chemistry");
    expect(conceptsOf(syllabus)).toEqual(["atomic-structure"]);
  });
});

describe("tidying and saving", () => {
  const good: StudyPackage = { id: "my-pack-abcde", name: "  My   pack ", subject: "chemistry", conceptIds: ["atomic-structure", "atomic-structure", "phy-power", "nope"], custom: true, goal: "  Year 1  pharmacy ", createdAt: "2026-12-26T00:00:00Z" };
  it("cleans the name, goal and topics", () => {
    const tidy = tidyPackage(good);
    expect(tidy).toMatchObject({ ok: true, pack: { name: "My pack", goal: "Year 1 pharmacy", conceptIds: ["atomic-structure"] } });
  });
  it("leaves out an empty goal", () => {
    const tidy = tidyPackage({ ...good, goal: "   " });
    expect(tidy.ok && "goal" in tidy.pack).toBe(false);
  });
  it("refuses a bad id, name, subject or an empty topic list, with a plain reason", () => {
    expect(tidyPackage({ ...good, id: "Bad Id!" })).toMatchObject({ ok: false });
    expect(tidyPackage({ ...good, name: "   " })).toMatchObject({ ok: false, reason: "Give the package a name." });
    expect(tidyPackage({ ...good, name: "x".repeat(61) })).toMatchObject({ ok: false });
    expect(tidyPackage({ ...good, subject: "biology" as unknown as StudySubject })).toMatchObject({ ok: false });
    expect(tidyPackage({ ...good, conceptIds: ["phy-power"] })).toMatchObject({ ok: false, reason: "Pick at least one topic." });
  });
  it("adds a package, or replaces the one with the same id, and removes by id", () => {
    const a = { ...good, id: "a" }, b = { ...good, id: "b" };
    expect(withPackage([a], b).map((pack) => pack.id)).toEqual(["a", "b"]);
    expect(withPackage([a, b], { ...a, name: "Renamed" }).map((pack) => pack.name)).toEqual(["Renamed", good.name]);
    expect(withoutPackage([a, b], "a").map((pack) => pack.id)).toEqual(["b"]);
  });
});

describe("savePackage and removePackage round trip through the store", () => {
  const memory = new Map<string, string>();
  beforeEach(() => {
    memory.clear();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => { memory.set(key, value); },
      removeItem: (key: string) => { memory.delete(key); },
    });
  });
  const pack = (id: string, subject: StudySubject = "physics", ids = ["phy-power"]): StudyPackage => ({ id, name: `Pack ${id}`, subject, conceptIds: ids, custom: true, createdAt: "2026-12-26T00:00:00Z" });

  it("saves a package for one user only and reads it back", () => {
    const saved = savePackage("user-1", pack("one"));
    expect(saved).toMatchObject({ ok: true });
    expect(JSON.parse([...memory.values()][0])).toHaveLength(1);
    expect([...memory.keys()][0]).toContain("user-1");
    expect(savePackage("user-2", pack("two"))).toMatchObject({ ok: true, packages: [{ id: "two" }] });
    expect(savePackage("user-1", pack("three"))).toMatchObject({ ok: true, packages: [{ id: "one" }, { id: "three" }] });
  });
  it("replaces a package saved twice under the same id", () => {
    savePackage("u", pack("same"));
    const again = savePackage("u", { ...pack("same"), name: "Renamed" });
    expect(again).toMatchObject({ ok: true });
    expect(again.ok && again.packages).toHaveLength(1);
  });
  it("does not save an invalid package", () => {
    expect(savePackage("u", pack("bad", "physics", ["atomic-structure"]))).toMatchObject({ ok: false, reason: "Pick at least one topic." });
    expect(memory.size).toBe(0);
  });
  it("removes a package and keeps the others", () => {
    savePackage("u", pack("a")); savePackage("u", pack("b"));
    expect(removePackage("u", "a").map((p) => p.id)).toEqual(["b"]);
    expect(removePackage("u", "missing").map((p) => p.id)).toEqual(["b"]);
  });
  it("ignores damaged saved text", () => {
    memory.set("learnerkits-study-v1:u:packages", "{not json");
    expect(savePackage("u", pack("fresh"))).toMatchObject({ ok: true, packages: [{ id: "fresh" }] });
    memory.set("learnerkits-study-v1:u:packages", JSON.stringify({ not: "a list" }));
    expect(savePackage("u", pack("fresh2"))).toMatchObject({ ok: true, packages: [{ id: "fresh2" }] });
  });
});

describe("the topic index behind the builder", () => {
  for (const subject of ["chemistry", "physics"] as const) describe(subject, () => {
    const list = conceptIndex(subject);
    it("has every topic of the manifest, once, in teaching order", () => {
      expect(new Set(list.map((c) => c.id))).toEqual(manifests[subject]);
      expect(list.map((c) => c.order)).toEqual(list.map((_, i) => i));
    });
    it("gives every topic a plain unit name and a real question count", () => {
      for (const concept of list) {
        expect(concept.unit.length, concept.id).toBeGreaterThan(2);
        expect(concept.unit, concept.id).not.toMatch(/^Unit \d|\(A Level\)$/);
        expect(concept.questions, concept.id).toBeGreaterThan(0);
        expect(concept.unit, concept.id).not.toBe("Other topics");
      }
    });
    it("lists the units of a depth in a filter", () => {
      expect(unitNames(subject).length).toBeGreaterThan(5);
      for (const level of ["igcse", "as", "a2"] as const) {
        const units = unitNames(subject, level);
        expect(units.length).toBeGreaterThan(0);
        for (const unit of units) expect(list.some((c) => c.level === level && c.unit === unit)).toBe(true);
      }
    });
  });

  it("searches titles and units, every word must match", () => {
    const list = conceptIndex("chemistry");
    const found = filterConcepts(list, { query: "titration", level: "all", unit: "all" });
    expect(found.length).toBeGreaterThan(2);
    for (const concept of found) expect(`${concept.title} ${concept.unit}`.toLowerCase()).toContain("titration");
    expect(filterConcepts(list, { query: "titration zzzz", level: "all", unit: "all" })).toEqual([]);
    expect(filterConcepts(list, { query: "  ", level: "all", unit: "all" })).toHaveLength(list.length);
  });
  it("filters by depth and by unit", () => {
    const list = conceptIndex("physics");
    expect(filterConcepts(list, { query: "", level: "a2", unit: "all" }).every((c) => c.level === "a2")).toBe(true);
    const unit = unitNames("physics", "as")[0];
    const inUnit = filterConcepts(list, { query: "", level: "all", unit });
    expect(inUnit.length).toBeGreaterThan(0);
    expect(inUnit.every((c) => c.unit === unit)).toBe(true);
  });
  it("groups topics under their unit without losing any", () => {
    const list = conceptIndex("chemistry");
    const groups = groupByUnit(list);
    expect(groups.flatMap((group) => group.concepts)).toHaveLength(list.length);
    expect(new Set(groups.map((group) => group.unit)).size).toBe(groups.length);
  });
  it("orders picks in teaching order and drops strangers", () => {
    const list = conceptIndex("physics");
    const picked = [list[10].id, list[2].id, "atomic-structure", "nope", list[2].id];
    expect(orderPicks("physics", picked)).toEqual([list[2].id, list[10].id]);
  });
});

describe("package ids", () => {
  it("are a slug of the name plus a short suffix and match the package pattern", () => {
    const id = makePackageId("My Physics: Waves & Light!", [], () => 0.5);
    expect(id).toMatch(packageSlugPattern);
    expect(id).toMatch(/^my-physics-waves-light-[a-z0-9]{5}$/);
  });
  it("copes with names that have no letters, accents or are very long", () => {
    expect(makePackageId("???", [], () => 0.1)).toMatch(/^package-[a-z0-9]{5}$/);
    expect(makePackageId("Électricité d’été", [], () => 0.2)).toMatch(/^electricite-d-ete-[a-z0-9]{5}$/);
    const long = makePackageId("a".repeat(200), [], () => 0.3);
    expect(long.length).toBeLessThanOrEqual(60);
    expect(long).toMatch(packageSlugPattern);
  });
  it("never repeats a taken id", () => {
    const first = makePackageId("Plan", [], () => 0.25);
    const values = [0.25, 0.25, 0.75];
    const second = makePackageId("Plan", [first], () => values.shift() ?? 0.9);
    expect(second).not.toBe(first);
  });
  it("differs from run to run with the default random source", () => {
    const ids = new Set(Array.from({ length: 40 }, () => makePackageId("Plan")));
    expect(ids.size).toBeGreaterThan(35);
  });
  it("does not use crypto.randomUUID", () => {
    const source = readFileSync(join(__dirname, "..", "lib", "study", "packageBuilder.ts"), "utf8");
    const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    expect(code).not.toMatch(/randomUUID|crypto\./);
  });
});

describe("building a custom package", () => {
  const list = conceptIndex("chemistry");
  const draft = { subject: "chemistry" as const, name: "  Year 1   pharmacy ", goal: " pass   the first term ", conceptIds: [list[5].id, list[1].id, list[5].id] };
  it("turns choices into a custom package in teaching order", () => {
    const taken = readyPackages.map((pack) => pack.id);
    const pack = newCustomPackage(draft, taken, new Date("2026-12-26T10:00:00Z"), () => 0.5);
    expect(pack).toMatchObject({ name: "Year 1 pharmacy", goal: "pass the first term", subject: "chemistry", custom: true, createdAt: "2026-12-26T10:00:00.000Z" });
    expect(pack.conceptIds).toEqual([list[1].id, list[5].id]);
    expect(pack.id).toMatch(packageSlugPattern);
    expect(tidyPackage(pack).ok).toBe(true);
  });
  it("explains what is missing", () => {
    expect(draftProblem(draft)).toBeNull();
    expect(draftProblem({ ...draft, conceptIds: [] })).toBe("Pick at least one topic.");
    expect(draftProblem({ ...draft, conceptIds: ["phy-power"] })).toBe("Pick at least one topic.");
    expect(draftProblem({ ...draft, name: "  " })).toBe("Give the package a name.");
    expect(draftProblem({ ...draft, name: "x".repeat(61) })).toMatch(/60 characters/);
    expect(draftProblem({ ...draft, goal: "x".repeat(161) })).toMatch(/160 characters/);
  });
  it("leaves the goal out when it is empty", () => {
    expect("goal" in newCustomPackage({ ...draft, goal: "  " })).toBe(false);
  });
});
