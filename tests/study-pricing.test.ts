import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  billingWords, bundleChargePercent, bundleMinSubjects, bundlePercent, cleanBuyChoice, formatPrice, launchActive, launchCents, launchEndsOn, launchPercent, packageListPrice, packagePrice,
  packageSize, packageTier, packageTiers, priceSubjectPasses, sameChoice, subjectPassListCents, tierCents, tierOutlook,
} from "@/lib/study/pricing";

// The prices come from docs/paddle-catalog.md. If that file changes, these tests say which number the code has to follow.
describe("the catalog prices", () => {
  it("a subject pass lists at $48 until the exam or $8 a month, and students pay half", () => {
    expect(subjectPassListCents).toEqual({ once: 4800, monthly: 800 });
    expect(launchPercent).toBe(50);
    expect([launchCents(4800), launchCents(800)]).toEqual([2400, 400]);
  });
  it("the three package sizes list at $18 / $30 / $48 for six months or $4 / $6 / $8 a month, and students pay half", () => {
    expect(packageTiers.map((tier) => [tier.size, tier.listCents.once, tier.listCents.monthly])).toEqual([
      ["starter", 1800, 400], ["standard", 3000, 600], ["library", 4800, 800],
    ]);
    expect(packageTiers.map((tier) => [tierCents(tier, "once"), tierCents(tier, "monthly")])).toEqual([[900, 200], [1500, 300], [2400, 400]]);
  });
  it("the launch offer always lands on whole cents", () => {
    for (const tier of packageTiers) for (const billing of ["once", "monthly"] as const) expect(launchCents(tier.listCents[billing]) * 2).toBe(tier.listCents[billing]);
  });
  it("matches the prices written in docs/paddle-catalog.md", () => {
    const doc = readFileSync(join(__dirname, "..", "docs", "paddle-catalog.md"), "utf8");
    expect(doc).toContain("Until my exam ($48 list, $24 after the launch offer; one-time)");
    expect(doc).toContain("Monthly ($8 list, $4)");
    expect(doc).toMatch(/Starter package, up to 5 topics.*\$18.*\$4/);
    expect(doc).toMatch(/Standard package, 6–12 topics.*\$30.*\$6/);
    expect(doc).toMatch(/Full subject library.*\$48.*\$8/);
    expect(doc).toContain("Launch offer: 50% off");
    expect(doc).toContain(`until ${launchEndsOn}`);
    expect(doc).toContain("Launch offer plus subject bundle: 65% off");
    expect(bundleMinSubjects).toBe(3);
    expect(bundlePercent).toBe(30);
  });
  it("one Paddle discount does the work of the launch offer and the bundle saving together", () => {
    expect(bundleChargePercent).toBe(65);
    for (const list of [4800, 800]) expect(list - Math.round((list * bundleChargePercent) / 100)).toBe(priceSubjectPasses(["a", "b", "c"], list === 4800 ? "once" : "monthly").paidUnitCents);
  });
});

describe("the launch offer ends", () => {
  it("runs through the whole of its last day (UTC) and not a moment longer", () => {
    expect(launchEndsOn).toBe("2027-06-30");
    expect(launchActive(new Date("2026-12-27T00:00:00Z"))).toBe(true);
    expect(launchActive(new Date("2027-06-30T23:59:59Z"))).toBe(true);
    expect(launchActive(new Date("2027-07-01T00:00:00Z"))).toBe(false);
    expect(launchActive(new Date("2030-01-01T00:00:00Z"))).toBe(false);
  });
  it("after it, a student pays the regular price for everything", () => {
    expect(launchCents(4800, false)).toBe(4800);
    expect(launchCents(800, false)).toBe(800);
    expect(packageTiers.map((tier) => [tierCents(tier, "once", false), tierCents(tier, "monthly", false)])).toEqual([[1800, 400], [3000, 600], [4800, 800]]);
    expect(packagePrice(3, "once", false)).toBe(1800);
    expect(packagePrice(40, "monthly", false)).toBe(800);
    expect(tierOutlook(5, "once", false)?.stepCents).toBe(3000 - 1800);
  });
  it("the bundle saving is part of the launch offer, so it ends with it", () => {
    const three = priceSubjectPasses(["chemistry", "physics", "biology"], "once", false);
    expect(three).toMatchObject({ count: 3, listSubtotalCents: 14400, launchSavingCents: 0, subtotalCents: 14400, discountCents: 0, totalCents: 14400, bundleApplied: false, percentOff: 0, moreForBundle: 0 });
    expect(priceSubjectPasses(["chemistry"], "monthly", false)).toMatchObject({ unitCents: 800, totalCents: 800 });
  });
});

describe("package size for a topic count", () => {
  it("maps the edges of each size", () => {
    expect(packageSize(1)).toBe("starter");
    expect(packageSize(5)).toBe("starter");
    expect(packageSize(6)).toBe("standard");
    expect(packageSize(12)).toBe("standard");
    expect(packageSize(13)).toBe("library");
    expect(packageSize(133)).toBe("library");
  });
  it("has no size for an empty or impossible count", () => {
    for (const bad of [0, -1, 2.5, NaN, Infinity]) expect(packageTier(bad)).toBeNull();
    expect(packagePrice(0, "once")).toBeNull();
  });
  it("prices a package from its tier", () => {
    expect(packagePrice(3, "once")).toBe(900);
    expect(packagePrice(3, "monthly")).toBe(200);
    expect(packagePrice(8, "once")).toBe(1500);
    expect(packagePrice(20, "monthly")).toBe(400);
  });
  it("covers every topic count from 1 to 200 with exactly one tier, and prices never go down as topics are added", () => {
    let previous = 0;
    for (let n = 1; n <= 200; n++) {
      const matches = packageTiers.filter((tier) => n >= tier.minTopics && (tier.maxTopics === null || n <= tier.maxTopics));
      expect(matches, `n=${n}`).toHaveLength(1);
      const price = packagePrice(n, "once")!;
      expect(price).toBeGreaterThanOrEqual(previous);
      previous = price;
    }
  });
});

describe("the next-size warning", () => {
  it("warns exactly when one more topic crosses into the next size", () => {
    const at5 = tierOutlook(5, "once")!;
    expect(at5.crossesOnNext).toBe(true);
    expect(at5.next?.size).toBe("standard");
    expect(at5.stepCents).toBe(600);
    expect(tierOutlook(12, "monthly")!.crossesOnNext).toBe(true);
    expect(tierOutlook(12, "monthly")!.stepCents).toBe(100);
  });
  it("says how many more topics fit at the same price", () => {
    expect(tierOutlook(2, "once")!.roomLeft).toBe(3);
    expect(tierOutlook(2, "once")!.crossesOnNext).toBe(false);
    expect(tierOutlook(9, "once")!.roomLeft).toBe(3);
  });
  it("has nothing to warn about at the top size or with nothing picked", () => {
    const top = tierOutlook(40, "once")!;
    expect(top.next).toBeNull();
    expect(top.roomLeft).toBeNull();
    expect(top.crossesOnNext).toBe(false);
    expect(tierOutlook(0, "once")).toBeNull();
  });
});

describe("the subject-pass basket", () => {
  it("one subject costs the launch price", () => {
    const one = priceSubjectPasses(["chemistry"], "once");
    expect(one).toMatchObject({ count: 1, listSubtotalCents: 4800, launchSavingCents: 2400, subtotalCents: 2400, discountCents: 0, totalCents: 2400, bundleApplied: false, moreForBundle: 2 });
  });
  it("two subjects get the launch offer and no bundle saving", () => {
    const two = priceSubjectPasses(["chemistry", "physics"], "monthly");
    expect(two).toMatchObject({ count: 2, listSubtotalCents: 1600, launchSavingCents: 800, subtotalCents: 800, discountCents: 0, totalCents: 800, bundleApplied: false, moreForBundle: 1 });
  });
  it("three or more subjects get a further 30% off every pass, until my exam", () => {
    const three = priceSubjectPasses(["chemistry", "physics", "biology"], "once");
    expect(three).toMatchObject({ count: 3, subtotalCents: 7200, discountCents: 2160, totalCents: 5040, bundleApplied: true, percentOff: 30, moreForBundle: 0, paidUnitCents: 1680 });
    expect(priceSubjectPasses(["a", "b", "c", "d"], "once").totalCents).toBe(4 * 1680);
  });
  it("three or more subjects get a further 30% off every pass, monthly", () => {
    const three = priceSubjectPasses(["chemistry", "physics", "maths"], "monthly");
    expect(three).toMatchObject({ subtotalCents: 1200, discountCents: 360, totalCents: 840, paidUnitCents: 280 });
  });
  it("counts a repeated subject once and an empty basket as nothing", () => {
    expect(priceSubjectPasses(["physics", "physics", "physics"], "once").count).toBe(1);
    expect(priceSubjectPasses([], "once")).toMatchObject({ count: 0, totalCents: 0, moreForBundle: 3, bundleApplied: false });
  });
  it("the bundle never makes a basket dearer than one with fewer subjects", () => {
    for (const billing of ["once", "monthly"] as const) {
      const two = priceSubjectPasses(["a", "b"], billing).totalCents;
      expect(priceSubjectPasses(["a", "b", "c"], billing).totalCents).toBeGreaterThan(two);
    }
  });
});

describe("formatting", () => {
  it("drops the cents from whole dollars and keeps two digits otherwise", () => {
    expect(formatPrice(2400)).toBe("$24");
    expect(formatPrice(4800)).toBe("$48");
    expect(formatPrice(400)).toBe("$4");
    expect(formatPrice(1680)).toBe("$16.80");
    expect(formatPrice(280)).toBe("$2.80");
    expect(formatPrice(5)).toBe("$0.05");
    expect(formatPrice(0)).toBe("$0");
    expect(formatPrice(5040)).toBe("$50.40");
  });
  it("names both billing choices for passes and packages", () => {
    expect(billingWords.pass.once.name).toBe("Until my exam");
    expect(billingWords.package.once.name).toBe("6 months");
    expect(billingWords.pass.monthly.per).toBe("a month");
  });
});

describe("a saved buy choice", () => {
  const allowed = ["chemistry", "physics"];
  it("keeps only open subjects, once each, and a known billing choice", () => {
    expect(cleanBuyChoice({ subjects: ["physics", "biology", "physics", 3], billing: "monthly" }, allowed)).toEqual({ subjects: ["physics"], billing: "monthly" });
  });
  it("rejects anything that is not a choice", () => {
    for (const bad of [null, undefined, "x", 4, { subjects: ["physics"] }, { subjects: ["physics"], billing: "weekly" }]) expect(cleanBuyChoice(bad, allowed)).toBeNull();
  });
  it("copes with a missing subject list", () => {
    expect(cleanBuyChoice({ billing: "once" }, allowed)).toEqual({ subjects: [], billing: "once" });
  });
  it("compares two choices regardless of order", () => {
    expect(sameChoice({ subjects: ["a", "b"], billing: "once" }, { subjects: ["b", "a"], billing: "once" })).toBe(true);
    expect(sameChoice({ subjects: ["a"], billing: "once" }, { subjects: ["a"], billing: "monthly" })).toBe(false);
    expect(sameChoice({ subjects: ["a"], billing: "once" }, { subjects: ["a", "b"], billing: "once" })).toBe(false);
  });
});
