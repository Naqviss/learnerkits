"use client";
import { MAX_QUOTE, trimSpan } from "@/lib/study/notes";

// Reads what the student has selected in a lesson as a region of the lesson plus character offsets in that region's text.
// A region is any element with data-region inside an element with data-concept. Its text is the text of its text nodes in order,
// with one "\n" wherever the next text belongs to a different paragraph or bullet (the nearest <p> or <li>). That is exactly
// what regionText() in lib/study/richtext.ts builds from the lesson's source, so offsets mean the same in both. Text inside
// [data-skip] (the hidden labels on highlights) is ignored.

const BLOCK = "p, li";

type Segment = { node: Text; start: number; length: number };

function collect(container: Element): { text: string; segments: Segment[] } {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => node.parentElement?.closest("[data-skip]") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  const segments: Segment[] = [];
  let text = "", previous: Element | null = null;
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    if (!node.data) continue;
    const hit = node.parentElement?.closest(BLOCK) ?? null;
    const block = hit && container.contains(hit) ? hit : container;
    if (previous && block !== previous) text += "\n";
    segments.push({ node, start: text.length, length: node.data.length });
    text += node.data;
    previous = block;
  }
  return { text, segments };
}

/** The text of one region, as offsets in a saved highlight count it. */
export const regionTextOf = (container: Element) => collect(container).text;

function offsetOf(segments: readonly Segment[], total: number, node: Node, offset: number): number {
  if (node.nodeType === Node.TEXT_NODE) {
    const hit = segments.find((segment) => segment.node === node);
    if (hit) return hit.start + Math.min(offset, hit.length);
  }
  // A boundary between elements: the first text at or after it.
  const probe = document.createRange();
  probe.setStart(node, offset);
  probe.collapse(true);
  for (const segment of segments) if (probe.comparePoint(segment.node, 0) >= 0) return segment.start;
  return total;
}

const regionOf = (root: HTMLElement, node: Node): HTMLElement | null => {
  const element = node.nodeType === Node.ELEMENT_NODE ? node as Element : node.parentElement;
  const hit = element?.closest<HTMLElement>("[data-region]") ?? null;
  return hit && root.contains(hit) ? hit : null;
};

export type SelectionInfo = {
  conceptId: string;
  region: string;
  /** The region's text and the trimmed span selected in it. */
  text: string;
  start: number;
  end: number;
  quote: string;
  tooLong: boolean;
  rect: { top: number; left: number; bottom: number; right: number };
};

/**
 * The selection, if it touches a region of this lesson. A selection that runs past the end of its region (triple-click, or
 * dragging into the next section) is cut at the region's end, and one that starts before a region begins at its start; the
 * quote shows exactly what will be highlighted.
 */
export function readSelection(root: HTMLElement): SelectionInfo | null {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return null;
  const range = selection.getRangeAt(0);
  const from = regionOf(root, range.startContainer), to = regionOf(root, range.endContainer);
  const container = from ?? to;
  if (!container) return null;
  const conceptId = container.closest("[data-concept]")?.getAttribute("data-concept");
  const region = container.getAttribute("data-region");
  if (!conceptId || !region) return null;
  const { text, segments } = collect(container);
  const start = from === container ? offsetOf(segments, text.length, range.startContainer, range.startOffset) : 0;
  const end = to === container ? offsetOf(segments, text.length, range.endContainer, range.endOffset) : text.length;
  const span = trimSpan(text, start, end);
  if (!span) return null;
  const box = range.getBoundingClientRect();
  if (box.width === 0 && box.height === 0) return null;
  const quote = text.slice(span.start, span.end);
  return { conceptId, region, text, start: span.start, end: span.end, quote, tooLong: quote.length > MAX_QUOTE, rect: { top: box.top, left: box.left, bottom: box.bottom, right: box.right } };
}

/** Collapses the selection. */
export function clearSelection() { window.getSelection()?.removeAllRanges(); }

/** Scrolls to an element and flashes it, without motion for students who ask for none. */
export function reveal(element: HTMLElement | null) {
  if (!element) return;
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || document.documentElement.getAttribute("data-low-data") === "on";
  element.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
  element.setAttribute("data-flash", "on");
  window.setTimeout(() => element.removeAttribute("data-flash"), 1800);
}
