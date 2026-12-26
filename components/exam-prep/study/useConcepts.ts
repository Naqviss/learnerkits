"use client";
import { useEffect, useState } from "react";
import { conceptLoaders, type ConceptId } from "@/lib/content/concepts";
import type { Concept } from "@/lib/content/types";

// Concepts are downloaded one file at a time, the first time a student opens them, and kept for the visit.
const loaded = new Map<string, Concept>();

export function loadConcept(id: string): Promise<Concept> {
  const hit = loaded.get(id);
  if (hit) return Promise.resolve(hit);
  const loader = conceptLoaders[id as ConceptId];
  if (!loader) return Promise.reject(new Error(`Unknown concept ${id}`));
  return loader().then((concept) => { loaded.set(id, concept); return concept; });
}

export type ConceptsState = { status: "loading" } | { status: "error" } | { status: "ready"; concepts: Concept[] };

/** The lessons and questions for some concepts, in the order asked for. */
export function useConcepts(ids: readonly string[]): ConceptsState {
  const key = ids.join("|");
  const [result, setResult] = useState<{ key: string; state: ConceptsState }>({ key: "", state: { status: "loading" } });
  useEffect(() => {
    let live = true;
    Promise.all(key.split("|").filter(Boolean).map(loadConcept))
      .then((concepts) => { if (live) setResult({ key, state: { status: "ready", concepts } }); })
      .catch(() => { if (live) setResult({ key, state: { status: "error" } }); });
    return () => { live = false; };
  }, [key]);
  return result.key === key ? result.state : { status: "loading" };
}
