import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { StudyView } from "@/components/exam-prep/ExamStudy";
import { readStudyTarget, studyHref } from "@/lib/exam-prep/study";

const course = { board: "cambridge", level: "igcse", subject: "physics" };
const render = (target: Parameters<typeof StudyView>[0]["target"]) => renderToStaticMarkup(<StudyView target={target} />);
const decode = (html: string) => html.replace(/&amp;/g, "&");

describe("the study shell", () => {
  it("shows the course tools beside a course and links each to its own screen", () => {
    const html = decode(render(course));
    for (const view of ["papers", "skills", "notes", "plan", "buy"] as const) expect(html, view).toContain(`href="${studyHref({ ...course, view })}"`);
    expect(html).toContain("Plans and pricing");
    expect(html).toContain("Physics");
  });

  it("marks the current screen for screen readers", () => {
    expect(decode(render({ ...course, view: "plan" }))).toMatch(/aria-current="page"[^>]*>Plan</);
    expect(decode(render(course))).toMatch(/aria-current="page"[^>]*>Course</);
  });

  it("holds paid screens until the account is known instead of flashing a lock", () => {
    for (const view of ["papers", "skills", "notes", "plan", "buy"] as const) expect(render({ ...course, view }), view).toContain("Checking your account");
  });

  it("opens a lesson without the course tools row", () => {
    const html = render({ ...course, topic: "physical-quantities-and-measurement" });
    expect(html).not.toContain("study tools");
  });

  it("studies a package on its own, with no board", () => {
    const html = render({ package: "no-such-package" });
    expect(html).toContain("We could not find that package");
  });

  it("opens the buying page with no board chosen", () => {
    const target = readStudyTarget(new URLSearchParams("view=buy"));
    expect(target).toEqual({ view: "buy" });
    expect(render(target)).toContain("Checking your account");
  });
});
