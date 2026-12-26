// Small seeded random numbers for the skills tools (command words and graph skills). Pure: no DOM, no React.
// A seed always gives the same numbers, so a student can retry the same set of graphs and a test can pin the data.

export type Rng = () => number;

/** mulberry32: a 32-bit generator that returns numbers in [0, 1). */
export function makeRng(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A 32-bit seed from any mix of words and numbers (FNV-1a). */
export function hashSeed(...parts: (string | number)[]): number {
  let hash = 2166136261;
  for (const char of parts.join("|")) {
    hash ^= char.codePointAt(0) as number;
    hash = Math.imul(hash, 16777619);
  }
  // Finish with an avalanche step, so seeds that differ by one character still give unrelated streams.
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35);
  hash ^= hash >>> 16;
  return hash >>> 0;
}

/** A whole number from `low` to `high`, both included. */
export const randomInt = (rng: Rng, low: number, high: number) => low + Math.floor(rng() * (high - low + 1));

export function choose<T>(rng: Rng, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)];
}

export function seededShuffle<T>(items: readonly T[], rng: Rng): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** A fresh set number for a "new set" request. Call it from an event handler, never while rendering. */
export const newSeed = () => 1 + Math.floor(Math.random() * 99998);
