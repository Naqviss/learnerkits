import { describe, expect, it } from "vitest";
import { canSwitchWorkspace, cleanProfile, workspaceForRole } from "@/lib/profile/fields";

const base = { fullName: "Ayesha Khan", role: "student", country: "PK", city: "Lahore", language: "Urdu", level: "GCSE / IGCSE / O Level", examBoard: "cambridge" };

describe("registration profile", () => {
  it("accepts a complete student form and ticks the newsletter by default", () => {
    const result = cleanProfile(base);
    expect(result).toEqual({ profile: { ...base, institution: null, examBoardOther: null, newsletter: true } });
  });

  it("keeps an unticked newsletter box", () => {
    expect(cleanProfile({ ...base, newsletter: false })).toMatchObject({ profile: { newsletter: false } });
  });

  it("asks for the board name when the student picks another board", () => {
    expect(cleanProfile({ ...base, examBoard: "other" })).toEqual({ error: "Please type the name of your exam board." });
    expect(cleanProfile({ ...base, examBoard: "other", examBoardOther: "Federal Board" })).toMatchObject({ profile: { examBoard: "other", examBoardOther: "Federal Board" } });
  });

  it("checks the fields each role needs", () => {
    expect(cleanProfile({ ...base, role: "parent", level: "" })).toEqual({ error: "Please choose your child’s level of study." });
    expect(cleanProfile({ ...base, role: "institute", level: "" })).toEqual({ error: "Please enter the name of your institute." });
    expect(cleanProfile({ ...base, role: "teacher", level: "" })).toMatchObject({ profile: { role: "teacher", level: null } });
    expect(cleanProfile({ ...base, country: "XX" })).toEqual({ error: "Please choose your country." });
    expect(cleanProfile({ ...base, role: "admin" })).toMatchObject({ error: expect.stringContaining("student, parent, teacher") });
  });

  it("gives students and parents the student workspace only", () => {
    expect(workspaceForRole("student")).toBe("student");
    expect(workspaceForRole("parent")).toBe("student");
    expect(workspaceForRole("teacher")).toBe("teacher");
    expect(workspaceForRole("institute")).toBe("teacher");
    expect(canSwitchWorkspace("student")).toBe(false);
    expect(canSwitchWorkspace("parent")).toBe(false);
    expect(canSwitchWorkspace("teacher")).toBe(true);
  });
});
