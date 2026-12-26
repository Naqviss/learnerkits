import type { Leaf } from "@/lib/content/syllabus";

/** The first two subtopics of every syllabus are free samples, like the other subjects' first two topics. */
export const isFreeLeaf = (leaf: Leaf) => leaf.index < 2;
