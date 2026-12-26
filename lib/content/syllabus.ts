import cambridgeIgcse from "../../content/chemistry/syllabi/cambridge-igcse-0620.json";
import cambridgeOLevel from "../../content/chemistry/syllabi/cambridge-olevel-5070.json";
import cambridgeAs from "../../content/chemistry/syllabi/cambridge-as-9701.json";
import cambridgeA from "../../content/chemistry/syllabi/cambridge-a-9701.json";
import pearsonGcse from "../../content/chemistry/syllabi/pearson-gcse-1ch0.json";
import pearsonIgcse from "../../content/chemistry/syllabi/pearson-igcse-4ch1.json";
import pearsonIas from "../../content/chemistry/syllabi/pearson-ias-wch11.json";
import pearsonIal from "../../content/chemistry/syllabi/pearson-ial-wch11.json";
import pearsonIal2027 from "../../content/chemistry/syllabi/pearson-ial-2027.json";
import physCambridgeIgcse from "../../content/physics/syllabi/cambridge-igcse-0625.json";
import physCambridgeOLevel from "../../content/physics/syllabi/cambridge-olevel-5054.json";
import physCambridgeAs from "../../content/physics/syllabi/cambridge-as-9702.json";
import physCambridgeA from "../../content/physics/syllabi/cambridge-a-9702.json";
import physPearsonGcse from "../../content/physics/syllabi/pearson-gcse-1ph0.json";
import physPearsonIgcse from "../../content/physics/syllabi/pearson-igcse-4ph1.json";
import physPearsonIas from "../../content/physics/syllabi/pearson-ias-xph11.json";
import physPearsonIal from "../../content/physics/syllabi/pearson-ial-wph11.json";
import physPearsonIal2027 from "../../content/physics/syllabi/pearson-ial-2027.json";
import type { StudySubject, Syllabus, SyllabusNode } from "./types";

/** Every syllabus tree, current and upcoming, per subject. Lessons and questions live in concept files; trees only point at them. */
export const chemistrySyllabi = [cambridgeIgcse, cambridgeOLevel, cambridgeAs, cambridgeA, pearsonGcse, pearsonIgcse, pearsonIas, pearsonIal, pearsonIal2027] as unknown as Syllabus[];
export const physicsSyllabi = [physCambridgeIgcse, physCambridgeOLevel, physCambridgeAs, physCambridgeA, physPearsonGcse, physPearsonIgcse, physPearsonIas, physPearsonIal, physPearsonIal2027] as unknown as Syllabus[];
export const studySyllabi: Record<StudySubject, Syllabus[]> = { chemistry: chemistrySyllabi, physics: physicsSyllabi };

export const isStudySubject = (value: string): value is StudySubject => value === "chemistry" || value === "physics";

/** Must match nodeSlug() in scripts/validate-content.mjs (a test compares them). */
export function slugify(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/['’.]/g, "-").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
export const nodeSlug = (node: Pick<SyllabusNode, "ref" | "title">) => slugify([node.ref, node.title].filter(Boolean).join(" "));

/** The syllabus a student studies for a subject, board and level. The upcoming Pearson IAL 2027 tree is never returned here. */
export function getStudySyllabus(subject: string, board: string, level: string): Syllabus | undefined {
  if (!isStudySubject(subject)) return undefined;
  return studySyllabi[subject].find((syllabus) => syllabus.board === board && syllabus.level === level && syllabus.status === "current");
}
export function upcomingStudySyllabus(subject: string, board: string, level: string): Syllabus | undefined {
  if (!isStudySubject(subject)) return undefined;
  return studySyllabi[subject].find((syllabus) => syllabus.board === board && syllabus.level === level && syllabus.status === "upcoming");
}

/** One studyable subtopic: a leaf of the tree with the unit it sits in. */
export type Leaf = { slug: string; ref?: string; title: string; concepts: string[]; unit: { slug: string; ref?: string; title: string }; index: number };
export type Unit = { slug: string; ref?: string; title: string; leaves: Leaf[] };

export function unitsOf(syllabus: Syllabus): Unit[] {
  let index = 0;
  return syllabus.tree.map((node) => {
    const unit = { slug: nodeSlug(node), ref: node.ref, title: node.title };
    const sources = node.children?.length ? node.children : [node];
    const leaves = sources.map((leaf): Leaf => ({ slug: nodeSlug(leaf), ref: leaf.ref, title: leaf.title, concepts: leaf.concepts ?? [], unit, index: index++ }));
    return { ...unit, leaves };
  });
}
export const leavesOf = (syllabus: Syllabus): Leaf[] => unitsOf(syllabus).flatMap((unit) => unit.leaves);
export const findLeaf = (syllabus: Syllabus, slug: string) => leavesOf(syllabus).find((leaf) => leaf.slug === slug);
/** Concept ids used by a syllabus, in teaching order and without repeats. */
export const conceptsOf = (syllabus: Syllabus) => [...new Set(leavesOf(syllabus).flatMap((leaf) => leaf.concepts))];
export const topicCount = (syllabus: Syllabus) => syllabus.tree.length;
