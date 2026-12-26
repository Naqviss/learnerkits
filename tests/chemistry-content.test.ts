import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { nodeSlug as scriptSlug, validateChemistry } from "../scripts/validate-content.mjs";
import { chemistrySyllabi, getStudySyllabus, leavesOf, nodeSlug, unitsOf, upcomingStudySyllabus } from "@/lib/content/syllabus";
import { boards, courses, getSyllabus, isVerified, liveSubjects, subjectCode } from "@/lib/exam-prep/catalog";
import { checkNumeric } from "@/lib/content/check";
import type { Concept, SyllabusNode } from "@/lib/content/types";

const root = join(__dirname, "..");
const report = validateChemistry();

describe("Chemistry content files", () => {
  it("pass every rule in scripts/validate-content.mjs", () => {
    expect(report.errors).toEqual([]);
  });
  it("has a concept file for every concept in the manifest", () => {
    expect(report.stats.missing ?? []).toEqual([]);
    expect(report.ids.length).toBeGreaterThan(100);
  });
  it("has a generated loader file that lists the same concepts", () => {
    const generated = readFileSync(join(root, "lib/content/chemistry/loaders.generated.ts"), "utf8");
    for (const id of report.ids) expect(generated, id).toContain(`"${id}": () => import(`);
  });
});

describe("answer keys", () => {
  const concepts = report.ids.filter((id) => existsSync(join(root, "content/chemistry/concepts", `${id}.json`))).map((id) => JSON.parse(readFileSync(join(root, "content/chemistry/concepts", `${id}.json`), "utf8")) as Concept);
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
  it("every multiple-choice answer index points at an option", () => {
    for (const concept of concepts) for (const question of concept.questions) if (question.type === "mcq") expect(question.options[question.answer], question.id).toBeTruthy();
  });
});

describe("syllabus trees", () => {
  const every = (nodes: SyllabusNode[]): SyllabusNode[] => nodes.flatMap((node) => [node, ...every(node.children ?? [])]);
  it("use the same slug function as the validator", () => {
    for (const syllabus of chemistrySyllabi) for (const node of every(syllabus.tree)) expect(nodeSlug(node), `${syllabus.id}: ${node.title}`).toBe(scriptSlug(node));
  });
  it("cover all eight qualifications, and keep the 2027 Pearson route out of the studied list", () => {
    for (const [board, level] of [["cambridge", "igcse"], ["cambridge", "olevel"], ["cambridge", "as"], ["cambridge", "a"], ["pearson", "igcse"], ["pearson", "gcse"], ["pearson", "ias"], ["pearson", "ial"]]) expect(getStudySyllabus("chemistry", board, level)?.status, `${board} ${level}`).toBe("current");
    expect(getStudySyllabus("chemistry", "pearson", "ial")?.id).toBe("pearson-ial-wch11");
    expect(upcomingStudySyllabus("chemistry", "pearson", "ial")?.id).toBe("pearson-ial-2027");
  });
  it("give every subtopic a unique address and at least one lesson", () => {
    for (const syllabus of chemistrySyllabi) {
      const leaves = leavesOf(syllabus), slugs = leaves.map((leaf) => leaf.slug);
      expect(new Set(slugs).size, syllabus.id).toBe(slugs.length);
      for (const leaf of leaves) expect(leaf.concepts.length, `${syllabus.id}: ${leaf.title}`).toBeGreaterThan(0);
      expect(leaves.map((leaf) => leaf.index)).toEqual(leaves.map((_, index) => index));
    }
  });
  it("number subtopics in reading order across units", () => {
    const syllabus = getStudySyllabus("chemistry", "cambridge", "igcse")!;
    expect(unitsOf(syllabus)[0].leaves[0].index).toBe(0);
    expect(unitsOf(syllabus).at(-1)!.leaves.at(-1)!.index).toBe(leavesOf(syllabus).length - 1);
  });
});

describe("exam-prep catalog", () => {
  it("opens Chemistry and Physics; Biology and Mathematics are locked", () => {
    expect(liveSubjects.map((subject) => subject.id)).toEqual(["physics", "chemistry"]);
    expect(courses).toHaveLength(boards.reduce((sum, board) => sum + board.levels.length, 0) * 2);
  });
  it("builds each Chemistry course's topic list from its syllabus tree", () => {
    for (const course of courses.filter((item) => item.subject === "chemistry")) {
      const tree = getStudySyllabus("chemistry", course.board, course.level)!;
      expect(getSyllabus(course).map((topic) => topic.name), `${course.board} ${course.level}`).toEqual(tree.tree.map((node) => node.title));
      expect(isVerified(course)).toBe(true);
      expect(subjectCode(course)).toBeTruthy();
    }
  });
});
