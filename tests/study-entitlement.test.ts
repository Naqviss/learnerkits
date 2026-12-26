import { describe, expect, it } from "vitest";
import { activeRows, cleanEntitlementRows, isStudyActive, packageCoverage, packageTopicsOf, passSubjectsOf, type StudyEntitlementRow } from "@/lib/billing/study-entitlement";
import { entitlementMode } from "@/lib/study/access";
import { newPurchases, purchaseSignature } from "@/lib/study/checkout";
import { accessText, describePurchase, endDateText } from "@/lib/study/purchaseText";

const now = new Date("2026-12-26T12:00:00Z");
const row = (over: Partial<StudyEntitlementRow> = {}): StudyEntitlementRow => ({
  kind: "pass", billing: "once", subject: "chemistry", board: "cambridge", level: "igcse", package_size: null, package_name: null, topics: null,
  status: "active", starts_at: "2026-12-01T00:00:00Z", ends_at: "2027-06-30T23:59:59Z", ...over,
});
const pack = (topics: string[], over: Partial<StudyEntitlementRow> = {}) => row({ kind: "package", board: null, level: null, package_size: "starter", topics, ...over });

describe("is a purchase active", () => {
  it("counts active, trialing and retrying purchases that have not reached their end date", () => {
    for (const status of ["active", "trialing", "past_due"]) expect(isStudyActive(row({ status }), now)).toBe(true);
    for (const status of ["paused", "canceled", "refunded"]) expect(isStudyActive(row({ status }), now)).toBe(false);
  });

  it("stops at the end date, to the second", () => {
    expect(isStudyActive(row({ ends_at: "2026-12-26T12:00:01Z" }), now)).toBe(true);
    expect(isStudyActive(row({ ends_at: "2026-12-26T12:00:00Z" }), now)).toBe(false);
    expect(isStudyActive(row({ ends_at: "2026-12-25T00:00:00Z" }), now)).toBe(false);
  });

  it("keeps a monthly plan open while it has no end date, and closes it when one passes", () => {
    expect(isStudyActive(row({ billing: "monthly", ends_at: null }), now)).toBe(true);
    expect(isStudyActive(row({ billing: "monthly", ends_at: "2027-01-26T00:00:00Z" }), now)).toBe(true);
    expect(isStudyActive(row({ billing: "monthly", ends_at: "2026-12-01T00:00:00Z" }), now)).toBe(false);
  });

  it("does not let a damaged end date open anything", () => {
    expect(isStudyActive(row({ ends_at: "not a date" }), now)).toBe(false);
  });
});

describe("what a pass opens", () => {
  it("opens its own subject only: a Chemistry pass never unlocks Physics", () => {
    const rows = [row()];
    expect(passSubjectsOf(rows, now)).toEqual(new Set(["chemistry"]));
    expect(entitlementMode("free", { rows, subject: "chemistry", now })).toBe("buyer");
    expect(entitlementMode("free", { rows, subject: "physics", now })).toBe("free");
    expect(entitlementMode("free", { rows, now })).toBe("free");
  });

  it("opens every subject for LearnerKits Premium, and nothing for an ended or refunded pass", () => {
    expect(entitlementMode("premium")).toBe("buyer");
    expect(entitlementMode("premium", { rows: [], subject: "physics", now })).toBe("buyer");
    expect(entitlementMode("free", { rows: [row({ status: "refunded" })], subject: "chemistry", now })).toBe("free");
    expect(entitlementMode("free", { rows: [row({ ends_at: "2026-06-30T23:59:59Z" })], subject: "chemistry", now })).toBe("free");
    expect(entitlementMode("unknown")).toBe("free");
  });

  it("does not let a package make a student a buyer of the whole subject", () => {
    expect(entitlementMode("free", { rows: [pack(["relative-masses"])], subject: "chemistry", now })).toBe("free");
  });

  it("keeps the old behaviour with no purchases at all", () => {
    expect(entitlementMode("free")).toBe("free");
    expect(activeRows([row(), row({ status: "canceled" })], now)).toHaveLength(1);
  });
});

describe("what a package opens", () => {
  it("opens exactly the topics it names, in its own subject", () => {
    const rows = [pack(["relative-masses", "mole-and-mass"]), pack(["phy-motion"], { subject: "physics" })];
    expect([...packageTopicsOf(rows, "chemistry", now)].sort()).toEqual(["mole-and-mass", "relative-masses"]);
    expect([...packageTopicsOf(rows, "physics", now)]).toEqual(["phy-motion"]);
  });

  it("adds up several packages, and ignores one that has ended", () => {
    const rows = [pack(["a-topic"]), pack(["b-topic"]), pack(["c-topic"], { ends_at: "2026-01-01T00:00:00Z" })];
    expect([...packageTopicsOf(rows, "chemistry", now)].sort()).toEqual(["a-topic", "b-topic"]);
  });

  it("measures how much of a package is paid for", () => {
    const rows = [pack(["a-topic", "b-topic"])];
    expect(packageCoverage(rows, "chemistry", ["a-topic", "b-topic"], now)).toEqual({ covered: ["a-topic", "b-topic"], missing: [], complete: true });
    expect(packageCoverage(rows, "chemistry", ["a-topic", "c-topic"], now)).toEqual({ covered: ["a-topic"], missing: ["c-topic"], complete: false });
    expect(packageCoverage([], "chemistry", ["a-topic"], now)).toEqual({ covered: [], missing: ["a-topic"], complete: false });
    expect(packageCoverage(rows, "chemistry", [], now).complete).toBe(false);
  });

  it("covers everything in a subject the student holds a pass for", () => {
    expect(packageCoverage([row()], "chemistry", ["any-topic", "other-topic"], now).complete).toBe(true);
    expect(packageCoverage([row()], "physics", ["phy-motion"], now).complete).toBe(false);
  });
});

describe("reading rows safely", () => {
  it("keeps only well-formed rows", () => {
    const good = row({ topics: null });
    const cleaned = cleanEntitlementRows([good, null, "x", { kind: "gift" }, { ...good, billing: "weekly" }, { ...good, subject: 5 }, { ...good, topics: ["a", 5] }]);
    expect(cleaned).toHaveLength(2);
    expect(cleaned[1].topics).toEqual(["a"]);
    expect(cleanEntitlementRows("not a list")).toEqual([]);
  });
});

describe("what the page says about a purchase", () => {
  it("says when access ends", () => {
    expect(endDateText("2027-06-30T23:59:59Z")).toBe("30 June 2027");
    expect(endDateText(null)).toBeNull();
    expect(accessText(row())).toBe("open until 30 June 2027");
    expect(accessText(row({ billing: "monthly", ends_at: null }))).toBe("renews every month");
    expect(accessText(row({ billing: "monthly", ends_at: "2027-01-26T10:00:00Z" }))).toBe("ends on 26 January 2027");
  });

  it("describes a pass and a package", () => {
    expect(describePurchase(row())).toBe("Chemistry subject pass, open until 30 June 2027");
    expect(describePurchase(pack(["a", "b", "c"], { package_name: "Calculations", subject: "physics", ends_at: "2027-06-26T10:00:00Z" })))
      .toBe("“Calculations”, a package of 3 physics topics, open until 26 June 2027");
    expect(describePurchase(pack(["a"], { billing: "monthly", ends_at: null }))).toBe("A package of 1 chemistry topic, renews every month");
  });
});

describe("recognising a new purchase after checkout", () => {
  it("counts only what was not there before", () => {
    const chemistry = row(), physics = row({ subject: "physics" });
    const baseline = [purchaseSignature(chemistry)];
    expect(newPurchases([chemistry], baseline)).toEqual([]);
    expect(newPurchases([chemistry, physics], baseline)).toEqual([physics]);
    expect(newPurchases([chemistry, physics], [])).toEqual([chemistry, physics]);
    expect(newPurchases([chemistry], null)).toEqual([chemistry]);
  });

  it("notices a second identical purchase (the same pass bought again for a later sitting is a different row)", () => {
    const first = row(), extended = row({ ends_at: "2027-11-30T23:59:59Z" });
    expect(newPurchases([first, extended], [purchaseSignature(first)])).toEqual([extended]);
  });
});
