import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { nodeSlug as scriptSlug, validatePhysics } from "../scripts/validate-content.mjs";
import { conceptsOf, getStudySyllabus, leavesOf, nodeSlug, physicsSyllabi, unitsOf, upcomingStudySyllabus } from "@/lib/content/syllabus";
import { boards, courses, getSyllabus, isVerified, liveSubjects, subjectCode } from "@/lib/exam-prep/catalog";
import { checkNumeric, unitOptions } from "@/lib/content/check";
import { conceptMeta } from "@/lib/content/concepts";
import type { Concept, SyllabusNode } from "@/lib/content/types";

const root = join(__dirname, "..");
const report = validatePhysics();
const manifest = JSON.parse(readFileSync(join(root, "content/physics/manifest.json"), "utf8")) as { concepts: { id: string; level: string; calc?: boolean; practical?: boolean }[] };
const concepts = report.ids.filter((id) => existsSync(join(root, "content/physics/concepts", `${id}.json`))).map((id) => JSON.parse(readFileSync(join(root, "content/physics/concepts", `${id}.json`), "utf8")) as Concept);

describe("Physics content files", () => {
  it("pass every rule in scripts/validate-content.mjs", () => {
    expect(report.errors).toEqual([]);
  });
  it("has a concept file for every concept in the manifest", () => {
    expect(report.stats.missing ?? []).toEqual([]);
    expect(report.ids.length).toBeGreaterThan(150);
  });
  it("has a generated loader file that lists the same concepts", () => {
    const generated = readFileSync(join(root, "lib/content/physics/loaders.generated.ts"), "utf8");
    for (const id of report.ids) expect(generated, id).toContain(`"${id}": () => import(`);
    for (const id of report.ids) expect(conceptMeta, id).toHaveProperty([id]);
  });
  it("uses the phy- prefix, so Physics and Chemistry ids can share one registry", () => {
    for (const id of report.ids) expect(id.startsWith("phy-"), id).toBe(true);
  });
});

describe("Physics answer keys", () => {
  it("every numeric answer passes its own marking, in its own unit", () => {
    for (const concept of concepts) for (const question of concept.questions) {
      if (question.type !== "numeric") continue;
      expect(checkNumeric(question, String(question.answer), question.unit ?? "").correct, question.id).toBe(true);
    }
  });
  it("every numeric answer is rejected when it is wrong by ten percent", () => {
    for (const concept of concepts) for (const question of concept.questions) {
      if (question.type !== "numeric" || question.answer === 0) continue;
      expect(checkNumeric(question, String(question.answer * 1.1), question.unit ?? "").valueOk, question.id).toBe(false);
    }
  });
  it("offers every numeric answer's unit in the answer box", () => {
    for (const concept of concepts) for (const question of concept.questions) if (question.type === "numeric" && question.unit) expect(unitOptions(question), question.id).toContain(question.unit);
  });
  it("is calculation-led: most calculation concepts carry at least four numeric questions", () => {
    const calc = new Set(manifest.concepts.filter((entry) => entry.calc).map((entry) => entry.id));
    const strong = concepts.filter((concept) => calc.has(concept.id) && concept.questions.filter((q) => q.type === "numeric").length >= 4);
    expect(strong.length / [...calc].length).toBeGreaterThan(0.8);
  });
  it("gives every core practical a method of six or more steps", () => {
    for (const entry of manifest.concepts.filter((item) => item.practical)) {
      const concept = concepts.find((item) => item.id === entry.id);
      expect(concept?.practical?.steps.length, entry.id).toBeGreaterThanOrEqual(6);
    }
  });
  it("keeps IGCSE-level wording on the IGCSE concepts: no concept file claims a different level from the manifest", () => {
    for (const entry of manifest.concepts) expect(concepts.find((concept) => concept.id === entry.id)?.level, entry.id).toBe(entry.level);
  });
});

describe("Physics units", () => {
  const numeric = (over = {}) => ({ id: "phy-x-01", type: "numeric" as const, q: "q", marks: 1, difficulty: 1 as const, why: "w", answer: 5, unit: "mΩ", working: ["a", "b"], ...over });
  it("tells milli from mega: a prefix is not case-insensitive", () => {
    expect(checkNumeric(numeric(), "5", "mΩ").correct).toBe(true);
    expect(checkNumeric(numeric(), "5", "MΩ").correct).toBe(false);
    expect(checkNumeric(numeric({ unit: "m s⁻¹" }), "5", "ms⁻¹").correct).toBe(false);
  });
  it("lists physics units for Physics questions and chemistry units for Chemistry ones", () => {
    expect(unitOptions(numeric({ unit: "N" }))).toContain("kW h");
    expect(unitOptions({ id: "mole-and-mass-01", unit: "mol" })).not.toContain("kW h");
  });
});

describe("Physics syllabus trees", () => {
  const every = (nodes: SyllabusNode[]): SyllabusNode[] => nodes.flatMap((node) => [node, ...every(node.children ?? [])]);
  it("use the same slug function as the validator", () => {
    for (const syllabus of physicsSyllabi) for (const node of every(syllabus.tree)) expect(nodeSlug(node), `${syllabus.id}: ${node.title}`).toBe(scriptSlug(node));
  });
  it("cover all eight qualifications, and keep the 2027 Pearson route out of the studied list", () => {
    for (const [board, level] of [["cambridge", "igcse"], ["cambridge", "olevel"], ["cambridge", "as"], ["cambridge", "a"], ["pearson", "igcse"], ["pearson", "gcse"], ["pearson", "ias"], ["pearson", "ial"]]) expect(getStudySyllabus("physics", board, level)?.status, `${board} ${level}`).toBe("current");
    expect(getStudySyllabus("physics", "pearson", "ial")?.id).toBe("pearson-ial-wph11");
    expect(upcomingStudySyllabus("physics", "pearson", "ial")?.id).toBe("pearson-ial-2027");
    expect(physicsSyllabi).toHaveLength(9);
  });
  it("give every subtopic a unique address and at least one lesson", () => {
    for (const syllabus of physicsSyllabi) {
      const leaves = leavesOf(syllabus), slugs = leaves.map((leaf) => leaf.slug);
      expect(new Set(slugs).size, syllabus.id).toBe(slugs.length);
      for (const leaf of leaves) expect(leaf.concepts.length, `${syllabus.id}: ${leaf.title}`).toBeGreaterThan(0);
    }
  });
  it("point each qualification at lessons of the right depth", () => {
    const allowed: Record<string, string[]> = { igcse: ["igcse"], olevel: ["igcse"], gcse: ["igcse"], as: ["as"], ias: ["as"], a: ["as", "a2"], ial: ["as", "a2"] };
    const levelOf = new Map(manifest.concepts.map((entry) => [entry.id, entry.level]));
    for (const syllabus of physicsSyllabi.filter((item) => item.status === "current")) for (const id of conceptsOf(syllabus)) expect(allowed[syllabus.level], `${syllabus.id}: ${id}`).toContain(levelOf.get(id));
  });
  it("number subtopics in reading order across units", () => {
    const syllabus = getStudySyllabus("physics", "cambridge", "igcse")!;
    expect(unitsOf(syllabus)[0].leaves[0].index).toBe(0);
    expect(unitsOf(syllabus).at(-1)!.leaves.at(-1)!.index).toBe(leavesOf(syllabus).length - 1);
  });
  it("name the specification each tree was written from", () => {
    const codes = Object.fromEntries(physicsSyllabi.map((syllabus) => [syllabus.id, syllabus.code]));
    expect(codes["cambridge-igcse-0625"]).toContain("0625");
    expect(codes["cambridge-as-9702"]).toBe("9702");
    expect(codes["pearson-gcse-1ph0"]).toBe("1PH0");
    expect(codes["pearson-igcse-4ph1"]).toContain("4PH1");
  });
});

describe("Physics in the exam-prep catalog", () => {
  it("opens Physics and Chemistry; Biology and Mathematics stay locked", () => {
    expect(liveSubjects.map((subject) => subject.id)).toEqual(["physics", "chemistry"]);
  });
  it("builds each Physics course's topic list from its syllabus tree", () => {
    for (const course of courses.filter((item) => item.subject === "physics")) {
      const tree = getStudySyllabus("physics", course.board, course.level)!;
      expect(getSyllabus(course).map((topic) => topic.name), `${course.board} ${course.level}`).toEqual(tree.tree.map((node) => node.title));
      expect(isVerified(course)).toBe(true);
      expect(subjectCode(course)).toBeTruthy();
    }
    expect(boards.length).toBe(2);
  });
});
