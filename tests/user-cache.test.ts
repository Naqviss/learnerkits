import { describe, expect, it } from "vitest";

// A minimal in-memory localStorage (the test environment is plain Node).
const store = new Map<string, string>();
Object.assign(globalThis, {
  window: globalThis,
  localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k), key: (i: number) => [...store.keys()][i] ?? null, get length() { return store.size; } },
});
import { clearUserCaches, readUserCache, writeUserCache } from "@/lib/cache/user-cache";

describe("signed-in data cache", () => {
  it("returns the last copy for that user only, until it is too old", () => {
    writeUserCache("u1", "studentState", { classes: 2 });
    expect(readUserCache("u1", "studentState")).toEqual({ classes: 2 });
    expect(readUserCache("u2", "studentState")).toBeNull();
    expect(readUserCache("u1", "studentState", -1)).toBeNull();
    expect(readUserCache(null, "studentState")).toBeNull();
  });

  it("forgets every user's data on sign-out but keeps other settings", () => {
    writeUserCache("u1", "premium", true);
    localStorage.setItem("learnerkits-profile:u1", "{}");
    localStorage.setItem("learnerkits-settings", "{}");
    clearUserCaches();
    expect(readUserCache("u1", "premium")).toBeNull();
    expect(localStorage.getItem("learnerkits-profile:u1")).toBeNull();
    expect(localStorage.getItem("learnerkits-settings")).toBe("{}");
  });
});
