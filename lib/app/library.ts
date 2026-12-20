import { getLocalizedSubject, getLocalizedSubjectName } from "@/lib/i18n/content";
import { visibleSubjectSlugs, type SubjectSlug } from "@/lib/subjects/catalog";
import { matchesTerms, normalizeSearch, searchTerms } from "@/lib/search/normalize";

/** Everything the app lists, in English, built once from the subject catalogue. */
export type LibrarySimulation = {
  slug: string;
  title: string;
  kind: string;
  concepts: string;
  outcome: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  duration: string;
  subject: SubjectSlug;
  subjectName: string;
  /** Lowercase text the search box matches against. */
  haystack: string;
};

export const librarySubjects = visibleSubjectSlugs.map((slug) => ({ slug, name: getLocalizedSubjectName("en", slug) }));

export const librarySimulations: LibrarySimulation[] = visibleSubjectSlugs.flatMap((subject) => {
  const subjectName = getLocalizedSubjectName("en", subject);
  return getLocalizedSubject("en", subject).simulations.map((sim) => ({
    slug: sim.slug, title: sim.title, kind: sim.kind, concepts: sim.concepts, outcome: sim.outcome,
    difficulty: sim.difficulty, duration: sim.duration, subject, subjectName,
    haystack: normalizeSearch([sim.title, sim.kind, sim.concepts, sim.outcome, subjectName, sim.slug.replace(/-/g, " ")].join(" ")),
  }));
});

export const simulationBySlug = Object.fromEntries(librarySimulations.map((sim) => [sim.slug, sim])) as Record<string, LibrarySimulation | undefined>;

export function searchSimulations(query: string, pool: LibrarySimulation[] = librarySimulations) {
  const terms = searchTerms(query);
  return terms.length ? pool.filter((sim) => matchesTerms(sim.haystack, terms)) : pool;
}

/** Simulations for a list of slugs, skipping any that no longer exist. */
export const simulationsFor = (slugs: readonly string[]) => slugs.flatMap((slug) => simulationBySlug[slug] ?? []);
