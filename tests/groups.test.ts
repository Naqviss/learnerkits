import { describe, expect, it } from "vitest";
import { compareGroups, groupInfos } from "@/lib/simulations/chemistry/groups";

describe("group comparison", () => {
  it("describes all 18 groups", () => {
    expect(groupInfos).toHaveLength(18);
  });
  it("gives rows and a takeaway for Group 1 against Group 17", () => {
    const c = compareGroups(1, 17);
    expect(c.rows.length).toBeGreaterThanOrEqual(4);
    expect(c.takeaway.length).toBeGreaterThan(20);
  });
});
