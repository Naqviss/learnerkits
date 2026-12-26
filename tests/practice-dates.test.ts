import { describe, expect, it } from "vitest";
import { cleanLog, observePractice, practiceDates, type PracticeLog } from "@/lib/study/practiceDates";

const record = (attempts: number) => ({ solved: [], recent: [], attempts });
const t0 = Date.UTC(2026, 10, 1), t1 = Date.UTC(2026, 10, 9), t2 = Date.UTC(2026, 10, 12);

describe("practice dates", () => {
  it("gives no date to practice that already existed when the log was made", () => {
    const log = observePractice(null, { concepts: { a: record(5), b: record(0) } }, t0);
    expect(log.since).toBe(t0);
    expect(log.concepts).toEqual({ a: { attempts: 5 } });
    expect(practiceDates(log)).toEqual({});
  });

  it("starts an empty log for a student with no practice, so their first answer is dated", () => {
    const log = observePractice(null, { concepts: {} }, t0);
    expect(log).toEqual({ since: t0, concepts: {} });
    const next = observePractice(log, { concepts: { a: record(1) } }, t1);
    expect(practiceDates(next)).toEqual({ a: t1 });
  });

  it("dates a lesson when its answer count grows, and only that lesson", () => {
    const first = observePractice(null, { concepts: { a: record(5), b: record(2) } }, t0);
    const second = observePractice(first, { concepts: { a: record(6), b: record(2) } }, t1);
    expect(practiceDates(second)).toEqual({ a: t1 });
    expect(second.since).toBe(t0);
  });

  it("returns the same object when nothing changed, so nothing needs saving", () => {
    const log: PracticeLog = { since: t0, concepts: { a: { attempts: 3, at: t1 } } };
    expect(observePractice(log, { concepts: { a: record(3) } }, t2)).toBe(log);
  });

  it("keeps an earlier date when the count has not grown", () => {
    const log: PracticeLog = { since: t0, concepts: { a: { attempts: 3, at: t1 } } };
    expect(practiceDates(observePractice(log, { concepts: { a: record(3) } }, t2))).toEqual({ a: t1 });
  });

  it("drops dates when the practice record is reset, and never invents one", () => {
    const log: PracticeLog = { since: t0, concepts: { a: { attempts: 6, at: t1 }, b: { attempts: 4, at: t1 } } };
    const reset = observePractice(log, { concepts: {} }, t2);
    expect(reset.concepts).toEqual({});
    const partial = observePractice(log, { concepts: { a: record(2), b: record(0) } }, t2);
    expect(partial.concepts).toEqual({ a: { attempts: 2 } });
    expect(practiceDates(partial)).toEqual({});
  });

  it("lets a last-practised timestamp on the practice record override the log", () => {
    const log: PracticeLog = { since: t0, concepts: { a: { attempts: 3, at: t1 } } };
    expect(practiceDates(log, { concepts: { a: { ...record(3), last: t2 } as never } })).toEqual({ a: t2 });
    expect(practiceDates(log, { concepts: { a: { ...record(3), last: "yesterday" } as never } })).toEqual({ a: t1 });
  });

  it("repairs a damaged saved log instead of trusting it", () => {
    expect(cleanLog(null)).toBeNull();
    expect(cleanLog("log")).toBeNull();
    expect(cleanLog({ since: "yesterday", concepts: {} })).toBeNull();
    expect(cleanLog({ since: t0 })).toBeNull();
    const good: PracticeLog = { since: t0, concepts: { a: { attempts: 3, at: t1 }, b: { attempts: 2 } } };
    expect(cleanLog(JSON.parse(JSON.stringify(good)))).toEqual(good);
    expect(cleanLog({ since: t0, concepts: { a: { attempts: -1 }, b: "x", c: { attempts: 2, at: "soon" }, d: null } })).toEqual({ since: t0, concepts: { c: { attempts: 2 } } });
  });
});
