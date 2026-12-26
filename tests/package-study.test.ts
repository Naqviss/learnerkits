import { describe, expect, it } from "vitest";
import { conceptMeta, type ConceptId } from "@/lib/content/concepts";
import type { Progress } from "@/lib/content/progress";
import { findLeaf } from "@/lib/content/syllabus";
import { cleanConceptIds, packageSyllabus, type StudyPackage } from "@/lib/study/packages";
import { featuresByMode, modeCan } from "@/lib/study/access";
import {
  canRemoveConcept, hiddenTopicCount, levelLabel, moveConcept, nextTopic, packageLeaves, packageProgress,
  packageSubject, packageToolHref, packageTools, removeConcept, reorderConcepts, uniqueSlugs, validatePackageGoal,
  validatePackageName, weakTopics, withDetails, withTopics,
} from "@/lib/study/packageStudy";

const A = "states-of-matter", B = "gas-behaviour", C = "diffusion", D = "atomic-structure";
const P1 = "phy-measurement-si-units", P2 = "phy-scalars-vectors", P3 = "phy-density";
const questions = (id: string) => conceptMeta[id as ConceptId].questions;
const solvedIds = (id: string, count: number) => Array.from({ length: count }, (_, i) => `${id}-q${i}`);
const pack = (conceptIds: string[], over: Partial<StudyPackage> = {}): StudyPackage => ({ id: "p1", name: "My pack", subject: "chemistry", conceptIds, custom: true, createdAt: "2026-01-01T00:00:00.000Z", ...over });
const progressOf = (concepts: Progress["concepts"]): Progress => ({ concepts, checks: {} });
const empty = progressOf({});

describe("packageLeaves", () => {
  it("lists the package topics in the student's order, one concept each", () => {
    const leaves = packageLeaves(pack([C, A, B]));
    expect(leaves.map((leaf) => leaf.concepts)).toEqual([[C], [A], [B]]);
    expect(leaves.map((leaf) => leaf.title)).toEqual([conceptMeta[C as ConceptId].title, conceptMeta[A as ConceptId].title, conceptMeta[B as ConceptId].title]);
  });
  it("ignores repeats and concepts that no longer exist", () => {
    expect(packageLeaves(pack([A, "not-a-concept", A, B])).map((leaf) => leaf.concepts[0])).toEqual([A, B]);
    expect(hiddenTopicCount(pack([A, "not-a-concept", A, B]))).toBe(2);
    expect(hiddenTopicCount(pack([A, B]))).toBe(0);
  });
  it("has no topics at all when none of the saved concepts exist", () => {
    expect(packageLeaves(pack(["not-a-concept"]))).toEqual([]);
    expect(packageLeaves(pack([]))).toEqual([]);
    expect(packageLeaves(pack([P1], { subject: "chemistry" }))).toEqual([]);
  });
  it("gives two concepts with the same title different slugs, and the first keeps the plain one", () => {
    const ids = ["carboxylic-acids-esters", "as-carboxylic-acids-esters"];
    expect(ids.every((id) => id in conceptMeta)).toBe(true);
    const leaves = packageLeaves(pack(ids));
    expect(leaves[0].slug).toBe("carboxylic-acids-and-esters");
    expect(leaves[1].slug).toBe("carboxylic-acids-and-esters-2");
    // The slug a syllabus search finds is still the first one, so addresses built from the title keep working.
    expect(findLeaf(packageSyllabus(pack(ids)), leaves[0].slug)?.concepts).toEqual([ids[0]]);
    expect(new Set(leaves.map((leaf) => leaf.slug)).size).toBe(2);
  });
  it("never reuses a slug that already exists when numbering repeats", () => {
    const leaf = (slug: string, n: number) => ({ slug, title: slug, concepts: [], unit: { slug: "u", title: "u" }, index: n });
    expect(uniqueSlugs([leaf("a", 0), leaf("a", 1), leaf("a-2", 2), leaf("a", 3)]).map((item) => item.slug)).toEqual(["a", "a-3", "a-2", "a-4"]);
  });
  it("reads the subject from the package, defaulting to Chemistry", () => {
    expect(packageSubject({ subject: "physics" })).toBe("physics");
    expect(packageSubject({ subject: "chemistry" })).toBe("chemistry");
    expect(packageSubject({ subject: "biology" })).toBe("chemistry");
  });
  it("builds a Physics package from Physics concepts only", () => {
    expect([P1, P2, P3].every((id) => id in conceptMeta)).toBe(true);
    const physics = pack([P1, P2, P3], { subject: "physics" });
    expect(packageSyllabus(physics).subject).toBe("physics");
    expect(packageLeaves(physics).map((leaf) => leaf.concepts[0])).toEqual([P1, P2, P3]);
    expect(packageProgress(empty, packageLeaves(physics)).total).toBe(questions(P1) + questions(P2) + questions(P3));
    // A Chemistry concept in a Physics package (or the other way round) is hidden, not studied.
    const mixed = pack([P1, A, P2], { subject: "physics" });
    expect(packageLeaves(mixed).map((leaf) => leaf.concepts[0])).toEqual([P1, P2]);
    expect(hiddenTopicCount(mixed)).toBe(1);
    expect(packageLeaves(pack([A, P1])).map((leaf) => leaf.concepts[0])).toEqual([A]);
  });
  it("labels concept levels", () => {
    expect(levelLabel("igcse")).toBe("IGCSE level");
    expect(levelLabel("as")).toBe("AS level");
    expect(levelLabel("a2")).toBe("A level (A2)");
  });
});

describe("packageProgress", () => {
  it("is empty and zero for a student who has not started", () => {
    const result = packageProgress(empty, packageLeaves(pack([A, B])));
    expect(result.solved).toBe(0);
    expect(result.total).toBe(questions(A) + questions(B));
    expect(result.percent).toBe(0);
    expect(result.topicsDone).toBe(0);
    expect(result.topicsStarted).toBe(0);
    expect(result.mastery.label).toBe("Not started");
    expect(result.topics.map((topic) => [topic.position, topic.done, topic.started])).toEqual([[1, false, false], [2, false, false]]);
  });
  it("counts solved questions across only the package's topics", () => {
    const progress = progressOf({
      [A]: { solved: solvedIds(A, questions(A)), recent: [1, 1, 1, 1], attempts: 4 },
      [B]: { solved: solvedIds(B, 3), recent: [1, 0, 1], attempts: 3 },
      [D]: { solved: solvedIds(D, 5), recent: [1, 1, 1, 1, 1], attempts: 5 }, // not in the package
    });
    const result = packageProgress(progress, packageLeaves(pack([A, B, C])));
    expect(result.solved).toBe(questions(A) + 3);
    expect(result.total).toBe(questions(A) + questions(B) + questions(C));
    expect(result.percent).toBe(Math.round(((questions(A) + 3) / result.total) * 100));
    expect(result.topicsDone).toBe(1);
    expect(result.topicsStarted).toBe(2);
    expect(result.topics[0]).toMatchObject({ done: true, started: true, percent: 100 });
    expect(result.topics[1]).toMatchObject({ done: false, started: true, solved: 3 });
    expect(result.topics[2]).toMatchObject({ done: false, started: false, solved: 0 });
  });
  it("says nothing about accuracy until four answers have been given", () => {
    const few = packageProgress(progressOf({ [A]: { solved: [], recent: [1, 1, 1], attempts: 3 } }), packageLeaves(pack([A])));
    expect(few.mastery).toMatchObject({ label: "Just started", percent: null });
    const enough = packageProgress(progressOf({ [A]: { solved: [], recent: [1, 1, 1, 0], attempts: 4 } }), packageLeaves(pack([A])));
    expect(enough.mastery).toMatchObject({ label: "Good", percent: 75 });
    expect(enough.topics[0].mastery.percent).toBe(75);
  });
  it("copes with a package with no topics", () => {
    const result = packageProgress(empty, []);
    expect(result).toMatchObject({ solved: 0, total: 0, percent: 0, topicsDone: 0, topics: [] });
  });
});

describe("nextTopic", () => {
  const finished = (id: string) => ({ solved: solvedIds(id, questions(id)), recent: [1, 1, 1, 1], attempts: 4 });
  const topicsFor = (progress: Progress, ids = [A, B, C]) => packageProgress(progress, packageLeaves(pack(ids))).topics;
  it("starts at the first topic when nothing is done", () => {
    expect(nextTopic(topicsFor(empty))?.slug).toBe(packageLeaves(pack([A]))[0].slug);
  });
  it("skips finished topics", () => {
    const topics = topicsFor(progressOf({ [A]: finished(A) }));
    expect(nextTopic(topics)?.leaf.concepts[0]).toBe(B);
  });
  it("goes back to the topic the student opened last while it is unfinished", () => {
    const topics = topicsFor(empty);
    expect(nextTopic(topics, topics[2].slug)?.slug).toBe(topics[2].slug);
  });
  it("moves on from a finished last topic, wrapping round to an earlier unfinished one", () => {
    const topics = topicsFor(progressOf({ [C]: finished(C) }));
    expect(nextTopic(topics, topics[2].slug)?.slug).toBe(topics[0].slug);
    const middle = topicsFor(progressOf({ [B]: finished(B) }));
    expect(nextTopic(middle, middle[1].slug)?.slug).toBe(middle[2].slug);
  });
  it("ignores a last topic that is not in the package", () => {
    const topics = topicsFor(empty);
    expect(nextTopic(topics, "some-other-topic")?.slug).toBe(topics[0].slug);
    expect(nextTopic(topics, null)?.slug).toBe(topics[0].slug);
  });
  it("is null when every topic is finished or there are none", () => {
    const topics = topicsFor(progressOf({ [A]: finished(A), [B]: finished(B), [C]: finished(C) }));
    expect(nextTopic(topics)).toBeNull();
    expect(nextTopic(topics, topics[1].slug)).toBeNull();
    expect(nextTopic([])).toBeNull();
  });
});

describe("weakTopics", () => {
  it("lists topics with low recent accuracy, lowest first", () => {
    const progress = progressOf({
      [A]: { solved: [], recent: [1, 1, 1, 1], attempts: 4 },   // 100%: strong
      [B]: { solved: [], recent: [1, 0, 0, 0], attempts: 4 },   // 25%: needs work
      [C]: { solved: [], recent: [1, 1, 0, 0, 1], attempts: 5 }, // 60%: good
      [D]: { solved: [], recent: [1, 0, 1, 0], attempts: 4 },   // 50%: getting there
    });
    const topics = packageProgress(progress, packageLeaves(pack([A, B, C, D]))).topics;
    expect(weakTopics(topics).map((topic) => topic.leaf.concepts[0])).toEqual([B, D]);
    expect(weakTopics(topics, 1)).toHaveLength(1);
  });
  it("is empty before there are enough answers", () => {
    expect(weakTopics(packageProgress(progressOf({ [A]: { solved: [], recent: [0, 0], attempts: 2 } }), packageLeaves(pack([A, B]))).topics)).toEqual([]);
  });
});

describe("editing the topic list", () => {
  it("moves a topic up or down by one place", () => {
    expect(moveConcept([A, B, C], B, -1)).toEqual([B, A, C]);
    expect(moveConcept([A, B, C], B, 1)).toEqual([A, C, B]);
  });
  it("does not move the first up or the last down, or a topic that is not there", () => {
    expect(moveConcept([A, B, C], A, -1)).toEqual([A, B, C]);
    expect(moveConcept([A, B, C], C, 1)).toEqual([A, B, C]);
    expect(moveConcept([A, B, C], D, 1)).toEqual([A, B, C]);
  });
  it("reorders from one place to another", () => {
    expect(reorderConcepts([A, B, C, D], 0, 2)).toEqual([B, C, A, D]);
    expect(reorderConcepts([A, B, C, D], 3, 0)).toEqual([D, A, B, C]);
    expect(reorderConcepts([A, B, C], 1, 1)).toEqual([A, B, C]);
    expect(reorderConcepts([A, B, C], -1, 1)).toEqual([A, B, C]);
    expect(reorderConcepts([A, B, C], 0, 3)).toEqual([A, B, C]);
    expect(reorderConcepts([A, B, C], 0.5, 1)).toEqual([A, B, C]);
  });
  it("does not change the list it is given", () => {
    const ids = [A, B, C];
    moveConcept(ids, B, -1); removeConcept(ids, A); reorderConcepts(ids, 0, 2);
    expect(ids).toEqual([A, B, C]);
  });
  it("removes a topic", () => {
    expect(removeConcept([A, B, C], B)).toEqual([A, C]);
    expect(removeConcept([A, B, C], D)).toEqual([A, B, C]);
  });
  it("keeps at least one topic", () => {
    expect(removeConcept([A, B], B)).toEqual([A]);
    expect(removeConcept([A], A)).toEqual([A]);
    expect(canRemoveConcept([A, B])).toBe(true);
    expect(canRemoveConcept([A])).toBe(false);
    expect(canRemoveConcept([A, "not-a-concept"])).toBe(false);
  });
  it("drops concepts of the other subject when told the package's subject", () => {
    const mixed = [P1, A, P2, P3];
    expect(moveConcept(mixed, P3, -1, "physics")).toEqual([P1, P3, P2]);
    expect(removeConcept(mixed, P1, "physics")).toEqual([P2, P3]);
    expect(reorderConcepts(mixed, 0, 2, "physics")).toEqual([P2, P3, P1]);
    expect(canRemoveConcept([P1, A], "physics")).toBe(false);
    expect(canRemoveConcept([P1, A])).toBe(true);
  });
  it("applies the cleanConceptIds rules to every result", () => {
    const messy = [A, "not-a-concept", B, A, C];
    expect(cleanConceptIds(messy)).toEqual([A, B, C]);
    expect(moveConcept(messy, C, -1)).toEqual([A, C, B]);
    expect(removeConcept(messy, A)).toEqual([B, C]);
    expect(reorderConcepts(messy, 0, 2)).toEqual([B, C, A]);
  });
});

describe("package name and goal", () => {
  it("accepts 1 to 60 characters and trims the ends", () => {
    expect(validatePackageName("  Year 1 pharmacy  ")).toEqual({ ok: true, value: "Year 1 pharmacy" });
    expect(validatePackageName("Year   1\tpharmacy")).toEqual({ ok: true, value: "Year 1 pharmacy" });
    expect(validatePackageName("a")).toEqual({ ok: true, value: "a" });
    expect(validatePackageName("a".repeat(60))).toEqual({ ok: true, value: "a".repeat(60) });
  });
  it("rejects an empty or too long name with a message", () => {
    for (const input of ["", "   ", "\t\n"]) expect(validatePackageName(input)).toMatchObject({ ok: false, error: expect.stringMatching(/name/i) });
    const long = validatePackageName("a".repeat(61));
    expect(long).toMatchObject({ ok: false });
    expect(long.ok === false && long.error).toContain("60");
    expect(validatePackageName(` ${"a".repeat(60)} `).ok).toBe(true);
  });
  it("treats the goal as optional and short", () => {
    expect(validatePackageGoal("  Finish by March ")).toEqual({ ok: true, value: "Finish by March" });
    expect(validatePackageGoal("   ")).toEqual({ ok: true, value: undefined });
    expect(validatePackageGoal("a".repeat(140)).ok).toBe(true);
    expect(validatePackageGoal("a".repeat(141)).ok).toBe(false);
  });
});

describe("the package after an edit", () => {
  const original = pack([A, B], { id: "one", goal: "Finish by March" });
  it("renames the package and trims the name", () => {
    const result = withDetails(original, { name: "  Chemistry bridge ", goal: "Finish by March" });
    expect(result).toMatchObject({ ok: true, pack: { id: "one", name: "Chemistry bridge", goal: "Finish by March", conceptIds: [A, B] } });
    expect(original.name).toBe("My pack");
  });
  it("sets, changes and clears the goal", () => {
    expect(withDetails(pack([A]), { name: "Pack", goal: " Pass the entrance test " })).toMatchObject({ ok: true, pack: { goal: "Pass the entrance test" } });
    const cleared = withDetails(original, { name: "Pack", goal: "  " });
    expect(cleared.ok && "goal" in cleared.pack).toBe(false);
  });
  it("reports what is wrong with the name or the goal, and changes nothing", () => {
    expect(withDetails(original, { name: "  ", goal: "" })).toEqual({ ok: false, errors: { name: expect.stringMatching(/name/i), goal: undefined } });
    expect(withDetails(original, { name: "x".repeat(61), goal: "ok" })).toMatchObject({ ok: false, errors: { name: expect.stringContaining("60") } });
    expect(withDetails(original, { name: "Fine", goal: "g".repeat(141) })).toMatchObject({ ok: false, errors: { goal: expect.stringContaining("140") } });
    expect(original).toMatchObject({ name: "My pack", goal: "Finish by March" });
  });
  it("replaces the topics, cleaned for the package's subject, and refuses an empty list", () => {
    expect(withTopics(original, [B, "nope", A, B]).conceptIds).toEqual([B, A]);
    expect(withTopics(original, [P1, B]).conceptIds).toEqual([B]);
    expect(withTopics(original, [])).toBe(original);
    expect(withTopics(original, ["nope"])).toBe(original);
    const physics = pack([P1, P2], { subject: "physics" });
    expect(withTopics(physics, [P2, A, P1]).conceptIds).toEqual([P2, P1]);
  });
});

describe("package tools", () => {
  it("lists only tools a package student has, and never the board-only ones", () => {
    for (const tool of packageTools) expect(modeCan("package", tool.feature)).toBe(true);
    const blocked = ["paperPractice", "checklist", "timetable"] as const;
    for (const feature of blocked) {
      expect(featuresByMode.package).not.toContain(feature);
      expect(packageTools.map((tool) => tool.feature)).not.toContain(feature);
    }
  });
  it("covers notes, command words, gap finder, graph skills and readiness", () => {
    expect(packageTools.map((tool) => tool.id)).toEqual(["notes", "command-words", "gap-finder", "graph-skills", "readiness"]);
  });
  it("links each tool to a study view for this package, with no board", () => {
    const href = packageToolHref({ id: "p1" }, packageTools[1]);
    const url = new URL(href, "https://learnerkits.com");
    expect(url.pathname).toBe("/en/exam-prep");
    expect(url.searchParams.get("package")).toBe("p1");
    expect(url.searchParams.get("view")).toBe("skills");
    expect(url.searchParams.get("tab")).toBe("command-words");
    expect(url.searchParams.has("board")).toBe(false);
    expect(new URL(packageToolHref({ id: "p1" }, packageTools[0]), "https://learnerkits.com").searchParams.has("tab")).toBe(false);
  });
});
