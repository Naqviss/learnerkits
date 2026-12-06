import { describe, expect, it } from "vitest";
import { canSwitchWorkspace, cleanProfile, workspaceForRole } from "@/lib/profile/fields";

const base = { fullName: "Ayesha Khan", role: "student", country: "PK", city: "Lahore", language: "Urdu", level: "GCSE / IGCSE / O Level", examBoard: "cambridge" };

describe("registration profile", () => {
  it("accepts a complete student form and ticks the newsletter by default", () => {
    const result = cleanProfile(base);
    expect(result).toEqual({ profile: { ...base, institution: null, phone: null, subjects: [], studentCount: null, teacherCount: null, examBoardOther: null, newsletter: true } });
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
    expect(cleanProfile({ ...base, role: "teacher", level: "" })).toEqual({ error: "Please choose at least one subject you teach." });
    expect(cleanProfile({ ...base, role: "teacher", level: "", subjects: ["Physics", "Physics", "Chemistry", "Hacking"] })).toMatchObject({ profile: { role: "teacher", level: null, subjects: ["Physics", "Chemistry"] } });
    expect(cleanProfile({ ...base, role: "institute", level: "", institution: "City Academy" })).toEqual({ error: "Please enter how many students and teachers your institute has." });
    expect(cleanProfile({ ...base, role: "institute", level: "", institution: "City Academy", studentCount: "450", teacherCount: 32 })).toMatchObject({ profile: { institution: "City Academy", studentCount: 450, teacherCount: 32 } });
    expect(cleanProfile({ ...base, institution: "Lahore Grammar School" })).toMatchObject({ profile: { institution: "Lahore Grammar School" } });
    expect(cleanProfile({ ...base, phone: "+92 300 1234567" })).toMatchObject({ profile: { phone: "+92 300 1234567" } });
    expect(cleanProfile({ ...base, phone: "call me" })).toMatchObject({ error: expect.stringContaining("phone number") });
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
