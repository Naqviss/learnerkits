// Notes and highlights: what is stored, how a highlight finds its place again when the lesson text changes slightly,
// how notes are grouped, searched and exported. Pure logic, no React or DOM, so it is unit-tested (tests/study-notes.test.ts).
//
// Everything here belongs to one student. A highlight keeps the passage as the student selected it (`quote`) and where it
// was (`anchor`: a region of the lesson, character offsets inside that region and a little text either side). When the
// lesson changes, `locate` looks for the passage again; if it cannot be found the note is kept and shown as "moved".

import { dayKey } from "./dates";
import { lineRegionText, regionText } from "./richtext";

export type HighlightColour = "yellow" | "green" | "blue" | "pink";

/** The colours a student can highlight with. Each has a text label, so colour is never the only signal. */
export const highlightColours: readonly { id: HighlightColour; label: string; colourName: string; hint: string }[] = [
  { id: "yellow", label: "Key point", colourName: "yellow", hint: "Something the exam is likely to ask for." },
  { id: "green", label: "Understood", colourName: "green", hint: "You can explain this without looking." },
  { id: "blue", label: "Check this", colourName: "blue", hint: "You are not sure yet. Ask or look it up." },
  { id: "pink", label: "Learn this", colourName: "pink", hint: "A fact or definition to memorise." },
];
const colourIds = highlightColours.map((colour) => colour.id) as readonly string[];
export const isHighlightColour = (value: unknown): value is HighlightColour => typeof value === "string" && colourIds.includes(value);
export const colourLabel = (colour: HighlightColour | null): string => highlightColours.find((item) => item.id === colour)?.label ?? "Note";

/** Longest passage a highlight can quote, and longest note. Keeps the stored record small and the export to what a student means to keep. */
export const MAX_QUOTE = 600;
export const MAX_NOTE = 2000;
export const MAX_ENTRIES = 3000;
const CONTEXT = 24;

export type Anchor = {
  /** Which part of the concept: "summary", "section:2", "worked:0:step:1", "mistake:3". Section numbers count every section, shown or not. */
  region: string;
  /** Character offsets into that region's text (see regionText in richtext.ts). */
  start: number;
  end: number;
  /** Up to 24 characters of text just before and just after, to tell apart repeated phrases. */
  before: string;
  after: string;
};

export type NoteEntry = {
  id: string;
  conceptId: string;
  /** Where the student was when they wrote it. Only a hint: the Notes screen falls back to the first subtopic that teaches the concept. */
  syllabusId: string;
  leafSlug: string;
  kind: "highlight" | "note";
  colour: HighlightColour | null;
  /** The passage as it was when highlighted. Empty for a free note. */
  quote: string;
  anchor: Anchor | null;
  /** The student's own words. May be empty for a highlight. */
  text: string;
  /** True when the passage can no longer be found in the lesson. Set by the lesson when it checks. */
  moved: boolean;
  createdAt: number;
  updatedAt: number;
};

export type NotesRecord = { v: 1; entries: NoteEntry[] };
export const emptyNotes: NotesRecord = { v: 1, entries: [] };

export const newEntryId = (now: number, random: number) => `n${now.toString(36)}${Math.floor(random * 1e9).toString(36)}`;
const cap = (value: string, max: number) => value.length > max ? value.slice(0, max) : value;

/** Reads a saved record, dropping anything damaged, so one bad entry can never hide the rest. */
export function normaliseNotes(raw: unknown): NotesRecord {
  const list = raw && typeof raw === "object" && Array.isArray((raw as { entries?: unknown }).entries) ? (raw as { entries: unknown[] }).entries : [];
  const entries: NoteEntry[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const entry = item as Partial<NoteEntry>;
    if (typeof entry.id !== "string" || !entry.id || seen.has(entry.id) || typeof entry.conceptId !== "string" || !entry.conceptId) continue;
    const kind = entry.kind === "highlight" ? "highlight" : entry.kind === "note" ? "note" : null;
    if (!kind) continue;
    const anchor = entry.anchor && typeof entry.anchor === "object" && typeof entry.anchor.region === "string" && Number.isFinite(entry.anchor.start) && Number.isFinite(entry.anchor.end)
      ? { region: entry.anchor.region, start: entry.anchor.start, end: entry.anchor.end, before: typeof entry.anchor.before === "string" ? entry.anchor.before : "", after: typeof entry.anchor.after === "string" ? entry.anchor.after : "" }
      : null;
    const quote = typeof entry.quote === "string" ? cap(entry.quote, MAX_QUOTE) : "";
    if (kind === "highlight" && (!quote || !anchor)) continue;
    seen.add(entry.id);
    entries.push({
      id: entry.id, conceptId: entry.conceptId,
      syllabusId: typeof entry.syllabusId === "string" ? entry.syllabusId : "", leafSlug: typeof entry.leafSlug === "string" ? entry.leafSlug : "",
      kind, colour: isHighlightColour(entry.colour) ? entry.colour : null,
      quote: kind === "highlight" ? quote : "", anchor: kind === "highlight" ? anchor : null,
      text: typeof entry.text === "string" ? cap(entry.text, MAX_NOTE) : "", moved: entry.moved === true,
      createdAt: Number.isFinite(entry.createdAt) ? entry.createdAt! : 0, updatedAt: Number.isFinite(entry.updatedAt) ? entry.updatedAt! : 0,
    });
  }
  return { v: 1, entries: entries.slice(0, MAX_ENTRIES) };
}

// ---------------------------------------------------------------------------------------------------------------------
// Changing the record. Each returns the same record when nothing changed, so a store write is skipped.

export function addEntry(record: NotesRecord, entry: NoteEntry): NotesRecord {
  if (record.entries.length >= MAX_ENTRIES || record.entries.some((item) => item.id === entry.id)) return record;
  return { ...record, entries: [...record.entries, { ...entry, text: cap(entry.text, MAX_NOTE), quote: cap(entry.quote, MAX_QUOTE) }] };
}

export type EntryPatch = Partial<Pick<NoteEntry, "text" | "colour" | "anchor" | "moved">>;

export function applyPatches(record: NotesRecord, patches: readonly { id: string; patch: EntryPatch; now?: number }[]): NotesRecord {
  let changed = false;
  const entries = record.entries.map((entry) => {
    const found = patches.filter((item) => item.id === entry.id);
    if (!found.length) return entry;
    let next = entry;
    for (const { patch, now } of found) {
      const merged: NoteEntry = { ...next, ...patch, text: patch.text !== undefined ? cap(patch.text, MAX_NOTE) : next.text };
      if (merged.text !== next.text || merged.colour !== next.colour || merged.moved !== next.moved || merged.anchor !== next.anchor) {
        // The student editing their words or colour is an update; the lesson re-checking a highlight is not.
        next = { ...merged, updatedAt: patch.text !== undefined || patch.colour !== undefined ? (now ?? next.updatedAt) : next.updatedAt };
      }
    }
    if (next !== entry) changed = true;
    return next;
  });
  return changed ? { ...record, entries } : record;
}

export function removeEntry(record: NotesRecord, id: string): NotesRecord {
  return record.entries.some((entry) => entry.id === id) ? { ...record, entries: record.entries.filter((entry) => entry.id !== id) } : record;
}

export const entriesForConcept = (record: NotesRecord, conceptId: string) => record.entries.filter((entry) => entry.conceptId === conceptId);

// ---------------------------------------------------------------------------------------------------------------------
// Anchors

/** Moves the ends of a span inwards past spaces and line breaks. Null when nothing is left. */
export function trimSpan(text: string, start: number, end: number): { start: number; end: number } | null {
  let from = Math.max(0, start), to = Math.min(text.length, end);
  while (from < to && /\s/.test(text[from])) from += 1;
  while (to > from && /\s/.test(text[to - 1])) to -= 1;
  return to > from ? { start: from, end: to } : null;
}

/** The anchor for the span [start, end) of a region's text. */
export function makeAnchor(region: string, text: string, start: number, end: number): Anchor {
  return { region, start, end, before: text.slice(Math.max(0, start - CONTEXT), start), after: text.slice(end, end + CONTEXT) };
}

export type Located = { region: string; start: number; end: number; /** exact: where it was. shifted: same words, new place. changed: the middle was edited. */ how: "exact" | "shifted" | "changed" };

function indexesOf(text: string, needle: string): number[] {
  const found: number[] = [];
  if (!needle) return found;
  for (let at = text.indexOf(needle); at >= 0; at = text.indexOf(needle, at + 1)) found.push(at);
  return found;
}
const commonSuffix = (a: string, b: string) => { let n = 0; while (n < a.length && n < b.length && a[a.length - 1 - n] === b[b.length - 1 - n]) n += 1; return n; };
const commonPrefix = (a: string, b: string) => { let n = 0; while (n < a.length && n < b.length && a[n] === b[n]) n += 1; return n; };

/** Runs of white space become one space; `map[i]` is where character i of the result came from. */
function collapse(text: string): { text: string; map: number[] } {
  let out = "", lastSpace = false;
  const map: number[] = [];
  for (let index = 0; index < text.length; index += 1) {
    if (/\s/.test(text[index])) { if (!lastSpace && out.length) { out += " "; map.push(index); } lastSpace = true; }
    else { out += text[index]; map.push(index); lastSpace = false; }
  }
  return { text: out, map };
}

type Candidate = { region: string; start: number; end: number };

/**
 * Finds a saved highlight in the lesson's current text. `texts` maps each region to its text. In order: where it was; the same
 * words elsewhere (nearest, then best matching surroundings, home region first); the same words with different spacing; and the
 * same beginning and end with the middle edited (only for passages of 30 characters or more). Null means "moved".
 */
export function locate(texts: Readonly<Record<string, string>>, quote: string, anchor: Anchor): Located | null {
  if (!quote) return null;
  const home = texts[anchor.region];
  if (home !== undefined && home.slice(anchor.start, anchor.end) === quote) return { region: anchor.region, start: anchor.start, end: anchor.end, how: "exact" };

  const regions = Object.keys(texts);
  const pick = (candidates: Candidate[]): Candidate | null => {
    if (!candidates.length) return null;
    const score = (candidate: Candidate) => {
      const text = texts[candidate.region];
      return commonSuffix(text.slice(Math.max(0, candidate.start - CONTEXT), candidate.start), anchor.before) + commonPrefix(text.slice(candidate.end, candidate.end + CONTEXT), anchor.after);
    };
    return [...candidates].sort((a, b) => score(b) - score(a) || Number(b.region === anchor.region) - Number(a.region === anchor.region) || Math.abs(a.start - anchor.start) - Math.abs(b.start - anchor.start))[0];
  };
  const settle = (hit: Candidate | null, how: Located["how"]): Located | null => {
    if (!hit) return null;
    const span = trimSpan(texts[hit.region], hit.start, hit.end);
    return span ? { region: hit.region, start: span.start, end: span.end, how } : null;
  };

  const exact = regions.flatMap((region) => indexesOf(texts[region], quote).map((start) => ({ region, start, end: start + quote.length })));
  const byWords = settle(pick(exact), "shifted");
  if (byWords) return byWords;

  const wanted = collapse(quote).text.trim();
  if (!wanted) return null;
  const spaced: Candidate[] = [];
  for (const region of regions) {
    const flat = collapse(texts[region]);
    for (const at of indexesOf(flat.text, wanted)) spaced.push({ region, start: flat.map[at], end: flat.map[at + wanted.length - 1] + 1 });
  }
  const bySpacing = settle(pick(spaced), "shifted");
  if (bySpacing) return bySpacing;

  if (wanted.length < 30) return null;
  const probe = 16, head = wanted.slice(0, probe), tail = wanted.slice(-probe);
  const edited: Candidate[] = [];
  for (const region of regions) {
    const flat = collapse(texts[region]);
    const tails = indexesOf(flat.text, tail);
    for (const h of indexesOf(flat.text, head)) {
      let best: { t: number; delta: number } | null = null;
      for (const t of tails) {
        const span = t + probe - h;
        if (t < h + probe || span < wanted.length * 0.6 || span > wanted.length * 1.5) continue;
        const delta = Math.abs(span - wanted.length);
        if (!best || delta < best.delta) best = { t, delta };
      }
      if (best) edited.push({ region, start: flat.map[h], end: flat.map[best.t + probe - 1] + 1 });
    }
  }
  return settle(pick(edited), "changed");
}

// ---------------------------------------------------------------------------------------------------------------------
// The lesson's regions

export type ConceptTextSource = {
  summary: string;
  sections: readonly { body: string }[];
  worked?: readonly { problem: string; steps: readonly string[]; answer: string }[];
  mistakes: readonly string[];
};

/** The text of every part of a concept a student can highlight, by region id. Section numbers count all sections, including hidden Supplement ones. */
export function conceptRegions(concept: ConceptTextSource): Record<string, string> {
  const regions: Record<string, string> = { summary: lineRegionText(concept.summary) };
  concept.sections.forEach((section, index) => { regions[`section:${index}`] = regionText(section.body); });
  concept.worked?.forEach((example, index) => {
    regions[`worked:${index}:problem`] = lineRegionText(example.problem);
    example.steps.forEach((step, stepIndex) => { regions[`worked:${index}:step:${stepIndex}`] = lineRegionText(step); });
    regions[`worked:${index}:answer`] = lineRegionText(example.answer);
  });
  concept.mistakes.forEach((mistake, index) => { regions[`mistake:${index}`] = lineRegionText(mistake); });
  return regions;
}

/** The regions whose words can be linked to the concept's glossary: the summary and the explanation sections. */
export const glossaryRegion = (region: string) => region === "summary" || region.startsWith("section:");

export type Mark = { id: string; start: number; end: number; colour: HighlightColour };

/** Where each highlight of a concept sits now, by entry id; null when it cannot be found. */
export function locateAll(entries: readonly NoteEntry[], texts: Readonly<Record<string, string>>): Map<string, Located | null> {
  const result = new Map<string, Located | null>();
  for (const entry of entries) if (entry.kind === "highlight" && entry.anchor) result.set(entry.id, locate(texts, entry.quote, entry.anchor));
  return result;
}

/** The highlights to draw in each region, newest first so the newest colour shows where two overlap. */
export function marksByRegion(entries: readonly NoteEntry[], located: ReadonlyMap<string, Located | null>): Record<string, Mark[]> {
  const out: Record<string, Mark[]> = {};
  for (const entry of [...entries].sort((a, b) => b.createdAt - a.createdAt)) {
    const spot = located.get(entry.id);
    if (!spot) continue;
    (out[spot.region] ??= []).push({ id: entry.id, start: spot.start, end: spot.end, colour: entry.colour ?? "yellow" });
  }
  return out;
}

/** What the lesson should write back after checking: moved flags, and new offsets for a highlight that has shifted. */
export function healPatches(entries: readonly NoteEntry[], located: ReadonlyMap<string, Located | null>, texts: Readonly<Record<string, string>>): { id: string; patch: EntryPatch }[] {
  const patches: { id: string; patch: EntryPatch }[] = [];
  for (const entry of entries) {
    if (entry.kind !== "highlight" || !entry.anchor) continue;
    const spot = located.get(entry.id);
    if (!spot) { if (!entry.moved) patches.push({ id: entry.id, patch: { moved: true } }); continue; }
    const patch: EntryPatch = {};
    if (entry.moved) patch.moved = false;
    if (spot.region !== entry.anchor.region || spot.start !== entry.anchor.start || spot.end !== entry.anchor.end) patch.anchor = makeAnchor(spot.region, texts[spot.region], spot.start, spot.end);
    if (Object.keys(patch).length) patches.push({ id: entry.id, patch });
  }
  return patches;
}

// ---------------------------------------------------------------------------------------------------------------------
// Grouping, filtering and export for the Notes screen

export type LeafLike = { slug: string; ref?: string; title: string; concepts: readonly string[] };
export type UnitLike = { slug: string; ref?: string; title: string; leaves: readonly LeafLike[] };
export type NoteGroup = { unit: { slug: string; ref?: string; title: string }; leaves: { leaf: { slug: string; ref?: string; title: string }; entries: NoteEntry[] }[] };

/**
 * The entries of one syllabus, grouped by unit and subtopic in syllabus order. An entry goes under the subtopic it was written in
 * when that subtopic still teaches the concept, otherwise under the first subtopic that does. Entries for concepts the syllabus does not teach are left out.
 */
export function groupNotes(entries: readonly NoteEntry[], units: readonly UnitLike[], syllabusId: string): NoteGroup[] {
  const placed = new Map<string, NoteEntry[]>();
  for (const entry of entries) {
    const leaves = units.flatMap((unit) => unit.leaves);
    const own = entry.syllabusId === syllabusId ? leaves.find((leaf) => leaf.slug === entry.leafSlug && leaf.concepts.includes(entry.conceptId)) : undefined;
    const leaf = own ?? leaves.find((item) => item.concepts.includes(entry.conceptId));
    if (!leaf) continue;
    placed.set(leaf.slug, [...(placed.get(leaf.slug) ?? []), entry]);
  }
  const groups: NoteGroup[] = [];
  for (const unit of units) {
    const leaves = unit.leaves.filter((leaf) => placed.has(leaf.slug)).map((leaf) => ({
      leaf: { slug: leaf.slug, ref: leaf.ref, title: leaf.title },
      entries: [...placed.get(leaf.slug)!].sort((a, b) => leaf.concepts.indexOf(a.conceptId) - leaf.concepts.indexOf(b.conceptId) || a.createdAt - b.createdAt),
    }));
    if (leaves.length) groups.push({ unit: { slug: unit.slug, ref: unit.ref, title: unit.title }, leaves });
  }
  return groups;
}

export type NoteFilter = { query: string; /** "all", one colour, "plain" (no colour) or "moved". */ colour: "all" | HighlightColour | "plain" | "moved" };

/** Keeps the entries that match the search words and colour. A group left with nothing is dropped. */
export function filterGroups(groups: readonly NoteGroup[], filter: NoteFilter): NoteGroup[] {
  const words = filter.query.toLowerCase().split(/\s+/).filter(Boolean);
  const out: NoteGroup[] = [];
  for (const group of groups) {
    const leaves = group.leaves.map((item) => ({
      leaf: item.leaf,
      entries: item.entries.filter((entry) => {
        if (filter.colour === "moved" ? !entry.moved : filter.colour === "plain" ? entry.colour !== null : filter.colour !== "all" && entry.colour !== filter.colour) return false;
        const hay = `${entry.text} ${entry.quote} ${colourLabel(entry.colour)} ${item.leaf.title} ${group.unit.title}`.toLowerCase();
        return words.every((word) => hay.includes(word));
      }),
    })).filter((item) => item.entries.length);
    if (leaves.length) out.push({ unit: group.unit, leaves });
  }
  return out;
}

export const countEntries = (groups: readonly NoteGroup[]) => groups.reduce((sum, group) => sum + group.leaves.reduce((inner, leaf) => inner + leaf.entries.length, 0), 0);

export type ExportMeta = { /** e.g. "Cambridge IGCSE Chemistry 0620" */ title: string; exportedAt: number };
export type ExportFormat = "markdown" | "text";

const itemsWord = (count: number) => `${count} ${count === 1 ? "item" : "items"}`;
const heading = (item: { ref?: string; title: string }) => [item.ref, item.title].filter(Boolean).join(" ");
const note = "Highlighted passages are short quotes from the lessons you studied. Everything else here is your own writing.";
const movedNote = "this passage has since changed in the lesson";

/** Escapes what Markdown would read as formatting, so a student's own words appear exactly as typed. */
export function markdownEscape(value: string): string {
  return value.replace(/[\\`*_{}\[\]<>|]/g, (char) => `\\${char}`).replace(/^(\s*)([#>+\-]|\d+[.)])(?=\s)/gm, "$1\\$2");
}

/**
 * The notes as a file the student keeps. Only what the student made is included: their notes, and the passages they highlighted
 * (capped at 600 characters each). Lesson text, definitions and mark-scheme wording are never exported.
 */
export function exportNotes(groups: readonly NoteGroup[], meta: ExportMeta, format: ExportFormat): string {
  const md = format === "markdown";
  const date = dayKey(meta.exportedAt);
  const lines: string[] = [];
  lines.push(md ? `# My notes: ${markdownEscape(meta.title)}` : `MY NOTES: ${meta.title}`, "");
  lines.push(`Exported from LearnerKits on ${date}. ${itemsWord(countEntries(groups))}.`, note, "");
  for (const group of groups) {
    lines.push(md ? `## ${markdownEscape(heading(group.unit))}` : heading(group.unit).toUpperCase(), "");
    for (const { leaf, entries } of group.leaves) {
      lines.push(md ? `### ${markdownEscape(heading(leaf))}` : heading(leaf), "");
      for (const entry of entries) {
        const label = colourLabel(entry.colour), when = dayKey(entry.createdAt);
        const kind = entry.kind === "highlight" ? "highlight" : "note";
        const quote = entry.quote.split("\n").filter((part) => part.trim());
        if (md) {
          lines.push(`- **${markdownEscape(label)}** (${kind}, ${when})${entry.moved ? ` _${movedNote}_` : ""}`);
          for (const part of quote) lines.push(`  > ${markdownEscape(part)}`);
          if (entry.text.trim()) { if (quote.length) lines.push(""); for (const part of entry.text.trim().split("\n")) lines.push(part.trim() ? `  ${markdownEscape(part)}` : ""); }
        } else {
          lines.push(`  [${label}] (${kind}, ${when})${entry.moved ? ` (${movedNote})` : ""}`);
          for (const part of quote) lines.push(`    "${part}"`);
          if (entry.text.trim()) for (const part of entry.text.trim().split("\n")) lines.push(part.trim() ? `    ${entry.quote ? "Note: " : ""}${part}` : "");
        }
        lines.push("");
      }
    }
  }
  return `${lines.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd()}\n`;
}

/** A safe file name such as "learnerkits-notes-cambridge-igcse-0620-2026-12-26.md". */
export function exportFileName(syllabusId: string, exportedAt: number, format: ExportFormat): string {
  const slug = syllabusId.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "course";
  return `learnerkits-notes-${slug}-${dayKey(exportedAt)}.${format === "markdown" ? "md" : "txt"}`;
}
