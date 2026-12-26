"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Feature } from "@/lib/study/access";
import type { StudyContext } from "@/lib/study/context";
import { studyHref } from "@/lib/exam-prep/study";
import base from "../examPrep.module.css";

const names: Record<Feature, string> = {
  fullCourse: "Every subtopic", commandWords: "Command word trainer", gapFinder: "Gap finder", notes: "Notes and highlights", focusTimer: "Focus timer", lowData: "Low-data mode",
  checklist: "Syllabus checklist", timetable: "Exam timetable", paperPractice: "Paper practice", graphSkills: "Graph skills", readiness: "Exam readiness", askTeacher: "Ask a teacher",
};

/**
 * Shows its children when the student's plan includes the feature; otherwise a short card that says what the feature is and where to
 * see what a subject pass includes. Use it around any paid study tool, so the free and bought screens differ in one place.
 */
export function FeatureGate({ ctx, feature, title = names[feature], pitch, children }: { ctx: Pick<StudyContext, "course" | "can">; feature: Feature; title?: string; pitch: string; children: ReactNode }) {
  if (ctx.can(feature)) return <>{children}</>;
  return <section className={base.gate} aria-label={`${title} is part of a subject pass`}>
    <div className={base.gateIcon} aria-hidden="true">✦</div>
    <span className="eyebrow">Part of a subject pass</span>
    <h2>{title}</h2>
    <p>{pitch}</p>
    <div className={base.gateActions}>
      <Link className="button primary" href={studyHref({ ...ctx.course, view: "buy" })}>See what a subject pass includes →</Link>
    </div>
  </section>;
}
