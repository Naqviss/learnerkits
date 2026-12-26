import { afterEach, describe, expect, it, vi } from "vitest";
import {
  addEntry, applyPatches, conceptRegions, countEntries, emptyNotes, exportFileName, exportNotes, filterGroups, groupNotes, healPatches, locate, locateAll, makeAnchor, markdownEscape,
  marksByRegion, normaliseNotes, removeEntry, trimSpan, type NoteEntry, type NotesRecord, type UnitLike,
} from "@/lib/study/notes";
import { atomise, leavesOfRich, parsePieces, parseRich, regionText } from "@/lib/study/richtext";
import { findTerms, placePopover, termVariants } from "@/lib/study/glossary";
import { lowDataChanges, lowDataOn } from "@/lib/study/lowData";
import { readStudy, writeStudy } from "@/lib/study/store";
import { dayKey, dayKeyBack } from "@/lib/study/dates";
import { getStudySyllabus, unitsOf } from "@/lib/content/syllabus";

const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min).getTime();

const entry = (over: Partial<NoteEntry> = {}): NoteEntry => ({
  id: "n1", conceptId: "mole-and-mass", syllabusId: "s", leafSlug: "moles", kind: "highlight", colour: "yellow", quote: "", anchor: null, text: "", moved: false, createdAt: at(2026, 12, 20), updatedAt: at(2026, 12, 20), ...over,
});
const highlight = (texts: Record<string, string>, region: string, quote: string, over: Partial<NoteEntry> = {}): NoteEntry => {
  const start = texts[region].indexOf(quote);
  return entry({ quote, anchor: makeAnchor(region, texts[region], start, start + quote.length), ...over });
};

describe("rich text model", () => {
  it("reads paragraphs, bullets and bold like RichText always has", () => {
    const blocks = parseRich("First **bold** line\ncontinues.\n\n- one\n- **two**\n\nLast.");
    expect(blocks.map((block) => block.kind)).toEqual(["p", "ul", "p"]);
    expect(leavesOfRich(blocks).map((line) => line.map((piece) => piece.text).join(""))).toEqual(["First bold line continues.", "one", "two", "Last."]);
    expect(parsePieces("a **b** c")).toEqual([{ text: "a ", bold: false }, { text: "b", bold: true }, { text: " c", bold: false }]);
    expect(parsePieces("****")).toEqual([{ text: "****", bold: false }]);
  });
  it("joins every paragraph and bullet with one line break and skips empty bullets", () => {
    expect(regionText("One.\n\n- a\n- \n- b\n\nTwo.")).toBe("One.\na\nb\nTwo.");
  });
  it("cuts a line at highlight and term edges", () => {
    const line = parsePieces("Use the **mole** to count.");
    const atoms = atomise(line, 10, [{ id: "h", start: 14, end: 22 }], [{ start: 18, end: 22, entry: 0 }]);
    expect(atoms.map((atom) => atom.text).join("")).toBe("Use the mole to count.");
    const mole = atoms.find((atom) => atom.text === "mole")!;
    expect(mole).toMatchObject({ bold: true, marks: ["h"], term: 0, start: 18, end: 22 });
    expect(atoms.find((atom) => atom.text === "Use ")!.marks).toEqual([]);
    expect(atoms.filter((atom) => atom.marks.includes("h")).map((atom) => atom.text).join("")).toBe("the mole");
  });
});

describe("anchors", () => {
  const home = "The mole is the amount of substance. One mole contains 6.02 x 10^23 particles.\nUse n = m / Mr to find moles from a mass in grams.";
  it("trims white space and line breaks from a selection", () => {
    expect(trimSpan("  hello \n", 0, 9)).toEqual({ start: 2, end: 7 });
    expect(trimSpan("   ", 0, 3)).toBeNull();
  });
  it("finds a highlight where it was saved", () => {
    const texts = { "section:0": home };
    const start = home.indexOf("amount of substance");
    const found = locate(texts, "amount of substance", makeAnchor("section:0", home, start, start + 19));
    expect(found).toEqual({ region: "section:0", start, end: start + 19, how: "exact" });
  });
  it("follows a highlight when text is added before it", () => {
    const quote = "n = m / Mr";
    const anchor = makeAnchor("section:0", home, home.indexOf(quote), home.indexOf(quote) + quote.length);
    const changed = `A new opening sentence. ${home}`;
    const found = locate({ "section:0": changed }, quote, anchor)!;
    expect(changed.slice(found.start, found.end)).toBe(quote);
    expect(found.how).toBe("shifted");
  });
  it("picks the right copy of a repeated phrase using the words around it", () => {
    const text = "Mole one. The mole is a count.\nSecond. The mole is a mass.";
    const second = text.lastIndexOf("The mole");
    const anchor = makeAnchor("s", text, second, second + 8);
    const found = locate({ s: `Added line.\n${text}` }, "The mole", anchor)!;
    expect(found.start).toBe(`Added line.\n${text}`.lastIndexOf("The mole"));
  });
  it("finds it again in another section when the sentence has moved", () => {
    const quote = "One mole contains 6.02 x 10^23 particles";
    const anchor = makeAnchor("section:0", home, home.indexOf(quote), home.indexOf(quote) + quote.length);
    const found = locate({ "section:0": "Nothing here now.", "section:2": `Counting. ${quote}.` }, quote, anchor);
    expect(found).toMatchObject({ region: "section:2", how: "shifted" });
  });
  it("copes with changed spacing and line breaks", () => {
    const quote = "amount of substance. One mole";
    const anchor = makeAnchor("section:0", home, home.indexOf(quote), home.indexOf(quote) + quote.length);
    const found = locate({ "section:0": "The mole is the amount  of\nsubstance.   One mole contains" }, quote, anchor)!;
    expect("The mole is the amount  of\nsubstance.   One mole contains".slice(found.start, found.end)).toBe("amount  of\nsubstance.   One mole");
  });
  it("keeps a long highlight when only the middle was edited", () => {
    const quote = "Chemists solve this by counting in very large batches, in the same way that a shop sells eggs by the dozen";
    const anchor = makeAnchor("s", `x ${quote} y`, 2, 2 + quote.length);
    const edited = "Chemists solve this by counting in big batches, in the same way that a shop sells eggs by the dozen";
    const found = locate({ s: `Intro. ${edited}. More.` }, quote, anchor)!;
    expect(found.how).toBe("changed");
    expect(`Intro. ${edited}. More.`.slice(found.start, found.end)).toBe(edited);
  });
  it("gives up, so the note is kept as moved, when the passage is gone", () => {
    const quote = "n = m / Mr";
    const anchor = makeAnchor("section:0", home, home.indexOf(quote), home.indexOf(quote) + quote.length);
    expect(locate({ "section:0": "A completely different explanation." }, quote, anchor)).toBeNull();
    expect(locate({}, quote, anchor)).toBeNull();
    // a short passage with a changed word is not guessed at
    expect(locate({ s: "Use n = m / Mw to find moles." }, quote, anchor)).toBeNull();
  });
  it("writes back moved flags and new offsets, and nothing when all is well", () => {
    const texts = { "section:0": `New line. ${home}` };
    const old = { "section:0": home };
    const kept = highlight(old, "section:0", "n = m / Mr", { id: "a" });
    const lost = highlight(old, "section:0", "amount of substance", { id: "b" });
    const gone = { "section:0": "Nothing." };
    const located = locateAll([kept, lost], texts);
    const patches = healPatches([kept, lost], located, texts);
    expect(patches).toHaveLength(2);
    expect(patches.find((item) => item.id === "a")!.patch.anchor!.start).toBe(texts["section:0"].indexOf("n = m / Mr"));
    const lostPatches = healPatches([kept, lost], locateAll([kept, lost], gone), gone);
    expect(lostPatches.map((item) => [item.id, item.patch.moved])).toEqual([["a", true], ["b", true]]);
    // already healed: nothing to write
    const healed = applyPatches({ v: 1, entries: [kept, lost] }, patches).entries;
    expect(healPatches(healed, locateAll(healed, texts), texts)).toEqual([]);
    // a moved note that is found again is cleared
    expect(healPatches([{ ...kept, moved: true }], locateAll([kept], old), old)[0].patch.moved).toBe(false);
  });
  it("draws newest highlights first in the region they sit in", () => {
    const texts = { "section:0": home };
    const a = highlight(texts, "section:0", "mole", { id: "a", createdAt: 1, colour: "green" });
    const b = highlight(texts, "section:0", "amount", { id: "b", createdAt: 2, colour: "pink" });
    const marks = marksByRegion([a, b], locateAll([a, b], texts));
    expect(marks["section:0"].map((mark) => [mark.id, mark.colour])).toEqual([["b", "pink"], ["a", "green"]]);
  });
  it("builds the regions of a concept with the same numbering as the lesson", () => {
    const regions = conceptRegions({ summary: "Sum**mary**.", sections: [{ body: "A.\n\n- b" }, { body: "C" }], worked: [{ problem: "P", steps: ["s1", "s2"], answer: "A" }], mistakes: ["m"] });
    expect(regions).toMatchObject({ summary: "Summary.", "section:0": "A.\nb", "section:1": "C", "worked:0:problem": "P", "worked:0:step:1": "s2", "worked:0:answer": "A", "mistake:0": "m" });
  });
});

describe("the saved record", () => {
  it("drops damaged entries and keeps the good ones", () => {
    const good = entry({ id: "ok", kind: "note", quote: "", text: "mine" });
    const record = normaliseNotes({ v: 1, entries: [good, null, { id: "x" }, { ...good, id: "ok" }, { ...entry({ id: "h" }), quote: "", anchor: null }, "text", { ...good, id: "colour", colour: "purple" }] });
    expect(record.entries.map((item) => item.id)).toEqual(["ok", "colour"]);
    expect(record.entries[1].colour).toBeNull();
    expect(normaliseNotes("nonsense")).toEqual(emptyNotes);
    expect(normaliseNotes(null)).toEqual(emptyNotes);
  });
  it("adds, edits and removes, returning the same record when nothing changes", () => {
    let record: NotesRecord = emptyNotes;
    record = addEntry(record, entry({ id: "a", kind: "note", text: "first" }));
    expect(addEntry(record, entry({ id: "a", kind: "note" }))).toBe(record);
    const edited = applyPatches(record, [{ id: "a", patch: { text: "second" }, now: 99 }]);
    expect(edited.entries[0]).toMatchObject({ text: "second", updatedAt: 99 });
    expect(applyPatches(edited, [{ id: "a", patch: { text: "second" } }])).toBe(edited);
    expect(applyPatches(edited, [{ id: "missing", patch: { text: "x" } }])).toBe(edited);
    expect(removeEntry(edited, "missing")).toBe(edited);
    expect(removeEntry(edited, "a").entries).toEqual([]);
    expect(addEntry(emptyNotes, entry({ id: "long", kind: "note", text: "x".repeat(5000) })).entries[0].text).toHaveLength(2000);
  });
});

const units: UnitLike[] = [
  { slug: "u1", ref: "1", title: "Particles", leaves: [{ slug: "1-1", ref: "1.1", title: "States", concepts: ["states"] }, { slug: "1-2", ref: "1.2", title: "Moles", concepts: ["mole-and-mass", "gas-volumes"] }] },
  { slug: "u2", title: "Energy", leaves: [{ slug: "2-1", title: "Heat", concepts: ["heat", "mole-and-mass"] }] },
];
const sample = (): NoteEntry[] => [
  entry({ id: "a", conceptId: "mole-and-mass", syllabusId: "s", leafSlug: "1-2", kind: "highlight", colour: "yellow", quote: "n = m / Mr", text: "Remember the triangle", createdAt: 3, anchor: makeAnchor("summary", "n = m / Mr", 0, 10) }),
  entry({ id: "b", conceptId: "states", kind: "note", colour: null, text: "Solids vibrate", createdAt: 1 }),
  entry({ id: "c", conceptId: "mole-and-mass", syllabusId: "s", leafSlug: "2-1", kind: "note", colour: "blue", text: "Used in energy too", createdAt: 2 }),
  entry({ id: "d", conceptId: "other-syllabus-concept", text: "not here" }),
  entry({ id: "e", conceptId: "gas-volumes", syllabusId: "other", leafSlug: "9-9", colour: "pink", quote: "24 dm3", moved: true, createdAt: 4, anchor: makeAnchor("summary", "24 dm3", 0, 6) }),
];

describe("grouping and filtering", () => {
  it("groups by unit and subtopic in syllabus order, using the subtopic where it was written", () => {
    const groups = groupNotes(sample(), units, "s");
    expect(groups.map((group) => group.unit.slug)).toEqual(["u1", "u2"]);
    expect(groups[0].leaves.map((item) => [item.leaf.slug, item.entries.map((x) => x.id)])).toEqual([["1-1", ["b"]], ["1-2", ["a", "e"]]]);
    expect(groups[1].leaves[0].entries.map((x) => x.id)).toEqual(["c"]);
    expect(countEntries(groups)).toBe(4);
  });
  it("searches words in notes, quotes and titles, and filters by colour", () => {
    const groups = groupNotes(sample(), units, "s");
    expect(countEntries(filterGroups(groups, { query: "triangle", colour: "all" }))).toBe(1);
    expect(countEntries(filterGroups(groups, { query: "MOLES", colour: "all" }))).toBe(2);
    expect(countEntries(filterGroups(groups, { query: "", colour: "yellow" }))).toBe(1);
    expect(countEntries(filterGroups(groups, { query: "", colour: "plain" }))).toBe(1);
    expect(countEntries(filterGroups(groups, { query: "", colour: "moved" }))).toBe(1);
    expect(filterGroups(groups, { query: "zzz", colour: "all" })).toEqual([]);
  });
  it("groups real syllabus notes for Chemistry and Physics", () => {
    for (const subject of ["chemistry", "physics"] as const) {
      const syllabus = getStudySyllabus(subject, "cambridge", "igcse")!;
      const real = unitsOf(syllabus);
      const leaf = real[0].leaves[0];
      const groups = groupNotes([entry({ id: "r", conceptId: leaf.concepts[0], kind: "note", text: "mine" })], real, syllabus.id);
      expect(groups[0].leaves[0].leaf.slug).toBe(leaf.slug);
    }
  });
});

describe("export", () => {
  const groups = () => groupNotes(sample(), units, "s");
  const meta = { title: "Cambridge IGCSE Chemistry 0620", exportedAt: at(2026, 12, 26) };
  it("writes Markdown with only the student's own words and quotes", () => {
    const text = exportNotes(groups(), meta, "markdown");
    expect(text).toContain("# My notes: Cambridge IGCSE Chemistry 0620");
    expect(text).toContain("Exported from LearnerKits on 2026-12-26. 4 items.");
    expect(text).toContain("## 1 Particles");
    expect(text).toContain("### 1.2 Moles");
    expect(text).toContain("- **Key point** (highlight, ");
    expect(text).toContain("  > n \\= m / Mr".replace("\\=", "="));
    expect(text).toContain("  Remember the triangle");
    expect(text).toContain("this passage has since changed in the lesson");
    expect(text).not.toContain("not here");
  });
  it("writes plain text without Markdown marks", () => {
    const text = exportNotes(groups(), meta, "text");
    expect(text).toContain("MY NOTES: Cambridge IGCSE Chemistry 0620");
    expect(text).toContain("1.2 Moles");
    expect(text).toContain('[Key point] (highlight, ');
    expect(text).toContain('"n = m / Mr"');
    expect(text).toContain("Note: Remember the triangle");
    expect(text).toContain("[Note] (note, ");
    expect(text).not.toMatch(/^#|\*\*/m);
  });
  it("shows a student's own text as typed, not as Markdown", () => {
    expect(markdownEscape("# not a heading\n- not a list\n*stars* and [links]")).toBe("\\# not a heading\n\\- not a list\n\\*stars\\* and \\[links\\]");
    const own = entry({ id: "z", conceptId: "states", kind: "note", colour: null, text: "# Heading?\n\n- item" });
    const text = exportNotes(groupNotes([own], units, "s"), meta, "markdown");
    expect(text).not.toMatch(/^\s*#\s*Heading/m);
    expect(text).toContain("\\# Heading?");
  });
  it("names the file from the course and the day", () => {
    expect(exportFileName("cambridge-igcse-0620", meta.exportedAt, "markdown")).toBe("learnerkits-notes-cambridge-igcse-0620-2026-12-26.md");
    expect(exportFileName("package-My Pack!", meta.exportedAt, "text")).toBe("learnerkits-notes-package-my-pack-2026-12-26.txt");
  });
  it("says so plainly when there is nothing to export", () => {
    expect(exportNotes([], meta, "text")).toContain("0 items");
  });
});

describe("glossary terms", () => {
  const glossary = [
    { term: "mole", definition: "d", markScheme: "m" },
    { term: "relative atomic mass (Ar)", definition: "d", markScheme: "m" },
    { term: "oxidation (of an alcohol)", definition: "d", markScheme: "m" },
    { term: "molar mass", definition: "d", markScheme: "m" },
  ];
  it("lists what a term can appear as", () => {
    expect(termVariants("relative atomic mass (Ar)")).toEqual(["relative atomic mass (Ar)", "relative atomic mass", "Ar"]);
    expect(termVariants("oxidation (of an alcohol)")).toEqual(["oxidation (of an alcohol)", "oxidation"]);
    expect(termVariants("kelvin (K)")).toEqual(["kelvin (K)", "kelvin"]);
    expect(termVariants("mole")).toEqual(["mole"]);
  });
  it("matches whole words, any case, first occurrence only", () => {
    const text = "A Mole is a count. Moles of gas, a molecule, another mole.";
    const hits = findTerms(text, glossary);
    expect(hits).toEqual([{ start: 2, end: 6, entry: 0 }]);
  });
  it("uses the shorter name and the bracketed abbreviation, longest term first", () => {
    const text = "The relative atomic mass shows; Ar is its symbol. The molar mass of a mole is Mr.";
    const hits = findTerms(text, glossary);
    expect(hits.map((hit) => [text.slice(hit.start, hit.end), hit.entry])).toEqual([["relative atomic mass", 1], ["molar mass", 3], ["mole", 0]]);
  });
  it("never links across a line break or inside another word, and never uses a term that is not in the glossary", () => {
    expect(findTerms("molar\nmass", glossary)).toEqual([]);
    expect(findTerms("Nothing relevant: atoms and ions.", glossary)).toEqual([]);
    expect(findTerms("moles", [])).toEqual([]);
    expect(findTerms("p.d. and (p.d.) and pd", [{ term: "potential difference (p.d.)", definition: "", markScheme: "" }]).map((hit) => hit.start)).toEqual([0]);
  });
  it("places a popover below the word, or above when there is no room, inside the viewport", () => {
    const viewport = { width: 360, height: 640 };
    expect(placePopover({ left: 300, top: 100, right: 340, bottom: 120 }, { width: 320, height: 150 }, viewport, { x: 0, y: 1000 })).toEqual({ left: 32, top: 1128, placement: "below" });
    const above = placePopover({ left: 10, top: 560, right: 50, bottom: 580 }, { width: 320, height: 300 }, viewport, { x: 0, y: 0 });
    expect(above).toEqual({ left: 10, top: 252, placement: "above" });
  });
});

describe("low-data mode reader", () => {
  const store = new Map<string, string>();
  afterEach(() => { vi.unstubAllGlobals(); store.clear(); });
  it("is off until a student turns it on, per student", () => {
    vi.stubGlobal("localStorage", { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); }, removeItem: (key: string) => { store.delete(key); } });
    expect(lowDataOn("u1")).toBe(false);
    writeStudy("u1", "low-data", true);
    expect(lowDataOn("u1")).toBe(true);
    expect(lowDataOn("u2")).toBe(false);
    expect(readStudy("u1", "low-data", false)).toBe(true);
  });
  it("is off when the browser has no storage", () => {
    expect(lowDataOn("anyone")).toBe(false);
  });
  it("lists plain changes and makes no size claim", () => {
    expect(lowDataChanges.length).toBeGreaterThanOrEqual(2);
    expect(lowDataChanges.join(" ")).not.toMatch(/\d+\s?(KB|MB|%)/i);
  });
});

describe("day keys", () => {
  it("are local calendar days and step back by calendar days", () => {
    expect(dayKey(at(2026, 12, 26, 23, 59))).toBe("2026-12-26");
    expect(dayKeyBack(at(2026, 3, 1), 1)).toBe("2026-02-28");
    expect(dayKeyBack(at(2026, 1, 2), 3)).toBe("2025-12-30");
  });
});
