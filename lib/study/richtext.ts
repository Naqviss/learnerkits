// The plain-text model behind RichText: paragraphs separated by a blank line, "- " bullet lines and **bold**.
// RichText renders from these functions, and the notes and glossary tools measure text with them, so a character
// offset means the same thing in the page, in a saved highlight and in a test. No React or DOM.

export type Piece = { text: string; bold: boolean };
export type RichBlock = { kind: "p"; line: Piece[] } | { kind: "ul"; items: Piece[][] };

/** One line split into plain and **bold** pieces. Empty pieces are dropped. */
export function parsePieces(text: string): Piece[] {
  return text.split(/(\*\*[^*]+\*\*)/)
    .map((part): Piece => part.startsWith("**") && part.endsWith("**") && part.length > 4 ? { text: part.slice(2, -2), bold: true } : { text: part, bold: false })
    .filter((piece) => piece.text !== "");
}

/** Paragraphs and bullet lists, exactly as RichText has always read them. */
export function parseRich(text: string): RichBlock[] {
  const blocks: RichBlock[] = [];
  for (const block of text.split(/\n{2,}/).map((item) => item.trim()).filter(Boolean)) {
    let paragraph: string[] = [], bullets: string[] = [];
    const flush = () => {
      if (paragraph.length) blocks.push({ kind: "p", line: parsePieces(paragraph.join(" ")) });
      if (bullets.length) blocks.push({ kind: "ul", items: bullets.map(parsePieces) });
      paragraph = []; bullets = [];
    };
    for (const line of block.split("\n")) {
      if (line.startsWith("- ")) { if (paragraph.length) flush(); bullets.push(line.slice(2)); }
      else { if (bullets.length) flush(); paragraph.push(line.trim()); }
    }
    flush();
  }
  return blocks;
}

/** Every paragraph and every bullet, in reading order. */
export const leavesOfRich = (blocks: RichBlock[]): Piece[][] => blocks.flatMap((block) => block.kind === "p" ? [block.line] : block.items);

const lineText = (pieces: Piece[]) => pieces.map((piece) => piece.text).join("");

/**
 * The text of a region as the student sees it: every paragraph and bullet in order, joined by one "\n".
 * Empty bullets are skipped. Saved highlights store offsets into this text.
 */
export function regionText(text: string): string {
  return leavesOfRich(parseRich(text)).map(lineText).filter(Boolean).join("\n");
}

/** The text of a region made of a single line (the summary, a step, a mistake). */
export const lineRegionText = (text: string): string => lineText(parsePieces(text));

export type MarkSpan = { id: string; start: number; end: number };
export type TermSpan = { start: number; end: number; entry: number };
export type Atom = { text: string; bold: boolean; /** Which piece of the line this came from. */ piece: number; start: number; end: number; /** Ids of the highlights covering this piece, first = the one drawn. */ marks: string[]; /** Index into the term spans, or null. */ term: number | null };

/**
 * Cuts one line at every place a highlight or a glossary term begins or ends, so each piece is covered by a fixed set of
 * highlights and at most one term. `offset` is where the line starts in the region text.
 */
export function atomise(line: Piece[], offset: number, marks: readonly MarkSpan[], terms: readonly TermSpan[]): Atom[] {
  const atoms: Atom[] = [];
  let position = offset;
  for (const [pieceIndex, piece] of line.entries()) {
    const start = position, end = position + piece.text.length;
    position = end;
    const cuts = new Set<number>([start, end]);
    for (const span of [...marks, ...terms]) {
      if (span.start > start && span.start < end) cuts.add(span.start);
      if (span.end > start && span.end < end) cuts.add(span.end);
    }
    const sorted = [...cuts].sort((a, b) => a - b);
    for (let index = 0; index < sorted.length - 1; index += 1) {
      const from = sorted[index], to = sorted[index + 1];
      const term = terms.findIndex((span) => span.start < to && span.end > from);
      atoms.push({ text: piece.text.slice(from - start, to - start), bold: piece.bold, piece: pieceIndex, start: from, end: to, marks: marks.filter((span) => span.start < to && span.end > from).map((span) => span.id), term: term < 0 ? null : term });
    }
  }
  return atoms;
}
