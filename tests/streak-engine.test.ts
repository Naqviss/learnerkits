import { describe, expect, it } from "vitest";
import { doneToday, emptyStreak, finishLesson, pickLesson, moodOf, overallMood, restorable, restore, streakOf } from "@/lib/streak/engine";
import { questionsFor } from "@/lib/streak/questions";
import { reminderPlan } from "@/lib/streak/reminders";
import { adDue } from "@/lib/ads/interstitial";
import { hasAdFree, periodName } from "@/lib/ads/premium";
import { parseState } from "@/lib/streak/store";

const on = (...days: number[]) => ({ ...emptyStreak, days });

describe("streaks", () => {
  it("counts days in a row and marks today", () => {
    const s = finishLesson(on(9), ["a", "b"], ["b"], 10);
    expect([streakOf(s, 10), streakOf(s, 11), streakOf(s, 12)]).toEqual([2, 2, 0]);
    expect(doneToday(s, 10)).toBe(true);
    expect(s).toMatchObject({ xp: 12, right: ["a"], wrong: ["b"], best: 2 });
  });
  it("picks a face: a miss first, then anything waiting", () => {
    expect([moodOf(emptyStreak, 10), moodOf(on(10), 10), moodOf(on(9), 10), moodOf(on(7), 10)]).toEqual(["new", "done", "waiting", "missed"]);
    expect(overallMood(["done", "waiting", "missed"])).toBe("missed");
    expect(overallMood(["done", "waiting"])).toBe("waiting");
    expect(overallMood(["done"])).toBe("done");
    expect(overallMood([])).toBe("new");
  });
  it("repairs one or two missed days, once a week", () => {
    const fixed = restore(on(1, 2, 3), 6);
    expect(streakOf(fixed, 6)).toBe(5);
    expect(restorable(on(1, 2, 3), 7)).toBeNull();
    expect(restorable(fixed, 9)).toBeNull();
    expect(streakOf(restore(on(1, 2, 3, 5), 5), 5)).toBe(5); // already practised on the day of the repair
  });
  it("gives ten easy new questions first, then brings mistakes back", () => {
    const list = questionsFor("physics"), first = pickLesson(list, emptyStreak, 1);
    expect(first).toHaveLength(10);
    expect(first.every((q) => q.level === 1)).toBe(true);
    const after = finishLesson(emptyStreak, first.map((q) => q.id), [first[0].id], 1);
    const second = pickLesson(list, after, 2);
    expect(second[0].id).toBe(first[0].id);
    expect(second.slice(1).some((q) => first.includes(q))).toBe(false);
  });
});

describe("reminders", () => {
  const state = parseState(JSON.stringify({ chosen: ["chemistry", "nonsense"], reminder: { on: true, hour: 18, minute: 0 } }));
  const now = new Date(2026, 11, 27, 9, 0);
  it("books 14 days, skipping today once its lesson is done", () => {
    expect(state.chosen).toEqual(["chemistry"]);
    expect(reminderPlan(state, now)).toHaveLength(14);
    const today = Math.floor((now.getTime() - now.getTimezoneOffset() * 60_000) / 86_400_000);
    const done = { ...state, subjects: { chemistry: on(today) } };
    expect(reminderPlan(done, now)[0].at.getDate()).toBe(28);
  });
});

describe("ad breaks", () => {
  it("waits two minutes between ads", () => {
    expect([adDue(0, 119_999), adDue(0, 120_000)]).toEqual([false, true]);
  });
});

describe("ad-free subscription", () => {
  it("counts only a paid purchase of the ad-free product", () => {
    expect(hasAdFree([{ productIdentifier: "ad_free", purchaseState: "1" }])).toBe(true);
    expect(hasAdFree([{ productIdentifier: "ad_free", purchaseState: "2" }, { productIdentifier: "other", purchaseState: "1" }])).toBe(false);
  });
  it("names the billing period", () => {
    expect([periodName({ numberOfUnits: 1, unit: 2 }), periodName({ numberOfUnits: 3, unit: 2, unitString: "month" }), periodName()]).toEqual(["month", "3 months", ""]);
  });
});
