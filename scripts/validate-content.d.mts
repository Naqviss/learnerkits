// Types for scripts/validate-content.mjs, so tests can import it.
export type ContentReport = {
  errors: string[];
  warnings: string[];
  stats: { concepts: number; questions: number; marks: number; words: number; byType: Record<string, number>; byLevel: Record<string, number>; syllabi: Record<string, number>; missing?: string[] };
  ids: string[];
  meta: { id: string; title: string; level: string; lab: string | null; questions: number; marks: number }[];
  written: string[];
};
/** @deprecated use ContentReport */
export type ChemistryReport = ContentReport;
export function validateContent(subject: "chemistry" | "physics"): ContentReport;
export function validateChemistry(): ContentReport;
export function validatePhysics(): ContentReport;
export function slugify(value: string): string;
export function nodeSlug(node: { ref?: string; title: string }): string;
