import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import fs from "node:fs";
import path from "node:path";
import type { ReactNode } from "react";
import { Lesson } from "@/components/exam-prep/study/Lesson";
import { RichLine, RichText, type Annotate } from "@/components/exam-prep/study/RichText";
import { conceptRegions, glossaryRegion, makeAnchor } from "@/lib/study/notes";
import { findTerms } from "@/lib/study/glossary";
import { regionText } from "@/lib/study/richtext";
import type { Concept } from "@/lib/content/types";

const bySubject: Record<string, Concept[]> = Object.fromEntries(["chemistry", "physics"].map((subject) => {
  const dir = path.join(process.cwd(), "content", subject, "concepts");
  return [subject, fs.readdirSync(dir).filter((file) => file.endsWith(".json")).sort().map((file) => JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")) as Concept)];
}));
const concepts: Concept[] = Object.values(bySubject).flat();

// The RichText that shipped before the study tools, kept here so the lessons are proven to render as they did.
function legacyInline(text: string): ReactNode {
  return <>{text.split(/(\*\*[^*]+\*\*)/).map((part, index) => part.startsWith("**") && part.endsWith("**") && part.length > 4 ? <strong key={index}>{part.slice(2, -2)}</strong> : part)}</>;
}
function legacyRichText(text: string, className?: string) {
  const blocks: ReactNode[] = [];
  for (const block of text.split(/\n{2,}/).map((item) => item.trim()).filter(Boolean)) {
    let paragraph: string[] = [], bullets: string[] = [];
    const flush = () => {
      if (paragraph.length) blocks.push(<p key={blocks.length}>{legacyInline(paragraph.join(" "))}</p>);
      if (bullets.length) blocks.push(<ul key={blocks.length}>{bullets.map((item, index) => <li key={index}>{legacyInline(item)}</li>)}</ul>);
      paragraph = []; bullets = [];
    };
    for (const line of block.split("\n")) {
      if (line.startsWith("- ")) { if (paragraph.length) flush(); bullets.push(line.slice(2)); }
      else { if (bullets.length) flush(); paragraph.push(line.trim()); }
    }
    flush();
  }
  return <div className={className}>{blocks}</div>;
}

const html = (node: ReactNode) => renderToStaticMarkup(<>{node}</>);

/** What the notes tools read from a page: text nodes in order, with a line break wherever the next text is in another paragraph or bullet. */
function collectText(markup: string): string {
  let text = "", block = 0, last = -1;
  const pattern = /<(\/?)(\w+)([^>]*)>|([^<]+)/g;
  for (const match of markup.matchAll(pattern)) {
    if (match[4] !== undefined) {
      const value = match[4].replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#x27;/g, "'");
      if (!value) continue;
      if (last !== -1 && block !== last) text += "\n";
      text += value; last = block;
    } else if (!match[1] && (match[2] === "p" || match[2] === "li")) block += 1;
  }
  return text;
}

describe("lessons without notes", () => {
  it("render their text exactly as they always did", () => {
    for (const concept of concepts) {
      for (const section of concept.sections) expect(html(<RichText text={section.body} className="x" />), concept.id).toBe(html(legacyRichText(section.body, "x")));
      for (const line of [concept.summary, ...concept.mistakes, ...(concept.worked?.flatMap((example) => [example.problem, ...example.steps, example.answer]) ?? [])]) expect(html(<RichLine text={line} />), concept.id).toBe(html(legacyInline(line)));
    }
  });
  it("show the same lesson with only the glossary buttons and the notes panel added (Chemistry and Physics)", () => {
    for (const subject of ["chemistry", "physics"]) {
      const concept = bySubject[subject].find((item) => item.glossary.length > 2)!;
      const markup = renderToStaticMarkup(<Lesson concepts={[concept]} tier="supplement" tiered={false} />);
      expect(markup).toContain(`id="concept-${concept.id}"`);
      expect(markup).toContain("Your notes");
      expect(markup).toContain("Add a note");
      expect(markup).toContain('aria-haspopup="dialog"');
      for (const section of concept.sections) expect(markup).toContain(section.heading.replace(/&/g, "&amp;").replace(/'/g, "&#x27;"));
    }
  });
});

describe("glossary words in every lesson", () => {
  it("use only the concept's own terms, once per section, as whole words", () => {
    let total = 0;
    for (const concept of concepts) {
      for (const [region, text] of Object.entries(conceptRegions(concept))) {
        if (!glossaryRegion(region)) continue;
        const hits = findTerms(text, concept.glossary);
        const seen = new Set<number>();
        for (const hit of hits) {
          expect(hit.entry, `${concept.id} ${region}`).toBeLessThan(concept.glossary.length);
          expect(seen.has(hit.entry), `${concept.id} ${region} repeats ${concept.glossary[hit.entry].term}`).toBe(false);
          seen.add(hit.entry);
          expect(text[hit.start - 1] ?? " ").not.toMatch(/[\p{L}\p{N}]/u);
          expect(text[hit.end] ?? " ").not.toMatch(/[\p{L}\p{N}]/u);
          expect(text.slice(hit.start, hit.end)).not.toContain("\n");
        }
        for (let at = 1; at < hits.length; at += 1) expect(hits[at].start).toBeGreaterThanOrEqual(hits[at - 1].end);
        total += hits.length;
      }
    }
    expect(total).toBeGreaterThan(1000);
  });
});

describe("drawing highlights and terms", () => {
  const annotated = (text: string, marks: { id: string; start: number; end: number }[], terms: { start: number; end: number; entry: number }[]) => {
    const annotate: Annotate = {
      marks, terms,
      renderMark: (ids, children, _edge, key) => <mark key={key} data-hl={ids[0]}>{children}</mark>,
      renderTerm: (entry, children, key) => <button key={key} type="button" data-term={entry}>{children}</button>,
    };
    return html(<RichText text={text} annotate={annotate} />);
  };
  const body = "The **mole** is the unit for amount of substance.\n\n- one mole has 6.02 x 10^23 particles\n- Mr is the **relative formula mass**\n\nLast paragraph here.";

  it("keeps the text itself unchanged and in the order offsets count it", () => {
    const text = regionText(body);
    const quote = "amount of substance.\none mole has 6.02";
    const start = text.indexOf(quote);
    const markup = annotated(body, [{ id: "h1", start, end: start + quote.length }], [{ start: text.indexOf("mole"), end: text.indexOf("mole") + 4, entry: 0 }]);
    expect(collectText(markup)).toBe(text);
    // the highlight spans a paragraph and a bullet, so it is drawn in two pieces that together read as the quote
    const pieces = [...markup.matchAll(/<mark data-hl="h1">(.*?)<\/mark>/g)].map((match) => match[1].replace(/<[^>]+>/g, ""));
    expect(pieces.join("\n")).toBe(quote);
  });
  it("draws overlapping highlights with the newest on top and a glossary word across bold and plain text", () => {
    const text = regionText(body);
    const a = text.indexOf("relative formula mass"), b = a + 9;
    const markup = annotated(body, [{ id: "new", start: b, end: b + 7 }, { id: "old", start: a, end: a + 21 }], [{ start: text.indexOf("mole is"), end: text.indexOf("mole is") + 4, entry: 1 }]);
    expect(collectText(markup)).toBe(text);
    expect(markup).toContain('data-hl="new"');
    expect(markup).toContain('data-hl="old"');
    expect(markup).toContain('data-term="1"');
  });
  it("matches the offsets a highlight is saved with", () => {
    const text = regionText(body);
    const anchor = makeAnchor("section:0", text, text.indexOf("Last"), text.indexOf("Last") + 4);
    expect(text.slice(anchor.start, anchor.end)).toBe("Last");
    expect(anchor.before.endsWith("particles\nMr is the relative formula mass\n".slice(-anchor.before.length))).toBe(true);
  });
});

describe("the study screens render", () => {
  it("shows the Notes screen's empty state for Chemistry and Physics, with a way into the first lesson", async () => {
    const { NotesView } = await import("@/components/exam-prep/study/tools/NotesView");
    const { getStudySyllabus } = await import("@/lib/content/syllabus");
    for (const subject of ["chemistry", "physics"] as const) {
      const syllabus = getStudySyllabus(subject, "cambridge", "igcse")!;
      const ctx = { course: { board: "cambridge", level: "igcse", subject }, syllabus, userId: "u1", mode: "free" as const, can: () => true };
      const markup = renderToStaticMarkup(<NotesView ctx={ctx} />);
      expect(markup).toContain("You have no notes or highlights in this course yet.");
      expect(markup).toContain("Open the first lesson");
      expect(markup).toContain(`subject=${subject}`);
      expect(markup).not.toContain("Download as Markdown");
    }
  });
  it("gates the Notes screen on the notes feature", async () => {
    const { NotesView } = await import("@/components/exam-prep/study/tools/NotesView");
    const { getStudySyllabus } = await import("@/lib/content/syllabus");
    const syllabus = getStudySyllabus("chemistry", "cambridge", "igcse")!;
    const markup = renderToStaticMarkup(<NotesView ctx={{ course: { board: "cambridge", level: "igcse", subject: "chemistry" }, syllabus, userId: null, mode: "free", can: () => false }} />);
    expect(markup).toContain("Notes and highlights is part of a subject pass");
  });
  it("shows the dock as one button with the timer and low-data mode behind it", async () => {
    const { StudyDock } = await import("@/components/exam-prep/study/tools/StudyDock");
    const markup = renderToStaticMarkup(<StudyDock userId="u1" />);
    expect(markup).toContain("Study tools");
    expect(markup).toContain('aria-expanded="false"');
    expect(markup).not.toContain("Low-data mode</h2>");
  });
});
