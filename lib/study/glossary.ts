// Finds a concept's own glossary terms in a region of lesson text, and places the definition popover. No React or DOM.

export type GlossaryLike = { term: string; definition: string; markScheme: string };
export type TermHit = { start: number; end: number; /** Index into the glossary array that was searched. */ entry: number };

const MIN_LENGTH = 2;

/**
 * The words a glossary entry can appear as in a lesson: the term itself, the term without a trailing bracket
 * ("relative atomic mass (Ar)" -> "relative atomic mass") and the bracket's own wording ("Ar", "proton number").
 * A bracket that only narrows the meaning ("(of an alcohol)") is not an alternative name. Longest first.
 */
export function termVariants(term: string): string[] {
  const clean = term.trim().replace(/\s+/g, " ");
  const found = new Set<string>([clean]);
  const bracket = /^(.*\S)\s*\(([^()]+)\)$/.exec(clean);
  if (bracket) {
    found.add(bracket[1].trim());
    const inside = bracket[2].trim();
    if (!/^(of|for|in|on|at|with|per)\b/i.test(inside)) found.add(inside);
  }
  return [...found].filter((variant) => variant.length >= MIN_LENGTH).sort((a, b) => b.length - a.length);
}

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Whole-word, case-insensitive matches of one variant. A word is a run of letters and digits, so "mole" is not found inside "molecule". */
function occurrences(text: string, variant: string): { start: number; end: number }[] {
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(variant).replace(/ /g, "[ \\u00a0]")}(?![\\p{L}\\p{N}])`, "giu");
  const hits: { start: number; end: number }[] = [];
  for (const match of text.matchAll(pattern)) {
    hits.push({ start: match.index!, end: match.index! + match[0].length });
  }
  return hits;
}

/**
 * The glossary terms to make tappable in one region of text: each entry at most once (its first free occurrence), whole words
 * only, longer terms first when two overlap. Only the entries given are ever used.
 */
export function findTerms(text: string, glossary: readonly GlossaryLike[]): TermHit[] {
  const order = glossary.map((entry, index) => ({ index, variants: termVariants(entry.term) }))
    .filter((item) => item.variants.length > 0)
    .sort((a, b) => b.variants[0].length - a.variants[0].length || a.index - b.index);
  const accepted: TermHit[] = [];
  const taken = (start: number, end: number) => accepted.some((hit) => hit.start < end && hit.end > start);
  for (const item of order) {
    const candidates = item.variants.flatMap((variant) => occurrences(text, variant)).sort((a, b) => a.start - b.start || b.end - a.end);
    const free = candidates.find((candidate) => !taken(candidate.start, candidate.end));
    if (free) accepted.push({ ...free, entry: item.index });
  }
  return accepted.sort((a, b) => a.start - b.start);
}

export type Box = { left: number; top: number; right: number; bottom: number };

/**
 * Where to put a popover of `size` next to `anchor`, in page coordinates: below the word when it fits, otherwise above,
 * and never outside the viewport sideways.
 */
export function placePopover(anchor: Box, size: { width: number; height: number }, viewport: { width: number; height: number }, scroll: { x: number; y: number }, gap = 8, margin = 8): { left: number; top: number; placement: "below" | "above" } {
  const room = viewport.height - anchor.bottom - gap, above = anchor.top - gap;
  const placement = size.height <= room || room >= above ? "below" : "above";
  const left = Math.max(margin, Math.min(anchor.left, viewport.width - size.width - margin));
  const top = placement === "below" ? anchor.bottom + gap : Math.max(margin, anchor.top - gap - size.height);
  return { left: left + scroll.x, top: top + scroll.y, placement };
}
