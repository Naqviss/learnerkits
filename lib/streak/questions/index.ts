import type { SubjectSlug } from "@/lib/subjects/catalog";
import { biology } from "./biology";
import { chemistry } from "./chemistry";
import { environment } from "./environment";
import { geography } from "./geography";
import { mathematics } from "./mathematics";
import { physics } from "./physics";
import { space } from "./space";
import type { Question } from "./make";

export type { Question } from "./make";
const builders: Record<SubjectSlug, () => Question[]> = { space, physics, geography, "environmental-science": environment, biology, chemistry, mathematics };
const cache = new Map<SubjectSlug, Question[]>();
export function questionsFor(subject: SubjectSlug) {
  let found = cache.get(subject);
  if (!found) cache.set(subject, (found = builders[subject]()));
  return found;
}
