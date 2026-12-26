"use client";

import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import { useAuth } from "@/lib/auth/session";
import { courseTitle, getBoard, getLevel, getSubject, type Course } from "@/lib/exam-prep/catalog";
import { studyHref, type StudyTarget, type StudyView } from "@/lib/exam-prep/study";
import type { Syllabus } from "@/lib/content/types";
import { modeCan, useStudyAccess, type StudyAccess } from "@/lib/study/access";
import { accessText } from "@/lib/study/purchaseText";
import type { StudyContext } from "@/lib/study/context";
import { getStudySyllabus } from "@/lib/content/syllabus";
import { packageLeaves } from "@/lib/study/packageStudy";
import { packageSyllabus, usePackages } from "@/lib/study/packages";
import base from "../examPrep.module.css";
import { Trail } from "../Trail";
import { ComingSoonCards } from "./ComingSoon";
import { BuyView } from "./buy/BuyView";
import { PackageLocked, PackagePartialNotice, TopicLocked, usePackageAccess } from "./buy/PackageLock";
import { PurchaseReturn } from "./buy/PurchaseReturn";
import { PackageView } from "./package/PackageView";
import { PapersView } from "./papers/PapersView";
import { Checklist } from "./plan/Checklist";
import { GapFinder } from "./plan/GapFinder";
import { PracticeClock } from "./plan/PracticeClock";
import { ReadinessCard } from "./plan/ReadinessCard";
import { TimetableCard } from "./plan/TimetableCard";
import { TodayPlan } from "./plan/TodayPlan";
import { SkillsView } from "./skills/SkillsView";
import { StudyCourse } from "./StudyCourse";
import { StudyTopic } from "./StudyTopic";
import styles from "./shell.module.css";
import study from "./study.module.css";
import { NotesView } from "./tools/NotesView";
import { StudyDock } from "./tools/StudyDock";

/** The study context for a board course: who is studying, with which plan, and what that plan includes. */
function useCourseContext(course: Course, syllabus: Syllabus): { ctx: StudyContext; ready: boolean; access: StudyAccess } {
  const { session } = useAuth();
  // A subject pass opens its own subject only, so what the student may use depends on the course's subject.
  const access = useStudyAccess(course.subject);
  return { ctx: { course, syllabus, userId: session?.user.id ?? null, mode: access.mode, can: access.can }, ready: access.status === "ready", access };
}

const navItems: { view: StudyView | undefined; label: string }[] = [
  { view: undefined, label: "Course" },
  { view: "papers", label: "Papers" },
  { view: "skills", label: "Skills" },
  { view: "notes", label: "Notes" },
  { view: "plan", label: "Plan" },
  { view: "buy", label: "Plans and pricing" },
];

/** The whole-course screens of a course, as a row of links. The current one is marked for screen readers as well as by colour. */
function StudyNav({ course, active }: { course: Course; active: StudyView | undefined }) {
  return <nav className={styles.nav} aria-label={`${courseTitle(course)} study tools`}>
    {navItems.map((item) => <Link key={item.label} href={studyHref({ ...course, view: item.view })} aria-current={item.view === active ? "page" : undefined}>{item.label}</Link>)}
  </nav>;
}

/** One line that says which plan the student is on and what it covers, so the free and bought screens are never confusing. */
function PlanStrip({ ctx, access }: { ctx: StudyContext; access: StudyAccess }) {
  const buy = studyHref({ ...ctx.course, view: "buy" });
  if (ctx.mode === "buyer") {
    const subject = getSubject(ctx.course.subject)?.name ?? "this";
    return <p className={styles.strip} role="note"><strong>Full access.</strong> Every subtopic and every study tool in this course is open to you.{access.pass ? ` Your ${subject} subject pass is ${accessText(access.pass)}.` : ""} <Link href={buy}>Your plan and receipts →</Link></p>;
  }
  return <p className={styles.strip} role="note"><strong>Free plan.</strong> The first two subtopics of every course are open, with the free study tools: notes, the gap finder, the syllabus checklist, the exam timetable and the focus timer. <Link href={buy}>See what a subject pass adds →</Link></p>;
}

/** A page heading and breadcrumb for a whole-course screen that does not draw its own. */
function ViewFrame({ ctx, name, eyebrow, title, intro, children }: { ctx: StudyContext; name: string; eyebrow: string; title: string; intro: string; children: ReactNode }) {
  const board = getBoard(ctx.course.board), level = getLevel(ctx.course.board, ctx.course.level), subject = getSubject(ctx.course.subject);
  return <>
    <Trail items={[
      ...(board ? [{ name: board.name, target: { board: board.id } }] : []),
      ...(board && level ? [{ name: level.name, target: { board: board.id, level: level.id } }] : []),
      ...(subject ? [{ name: subject.name, target: ctx.course }] : []),
      { name },
    ]} />
    <header className={base.hero}>
      <span className="eyebrow">{eyebrow} · {courseTitle(ctx.course)}</span>
      <h2>{title}</h2>
      <p>{intro}</p>
    </header>
    {children}
  </>;
}

function PlanView({ ctx, tab }: { ctx: StudyContext; tab?: string }) {
  // A link such as ?view=plan&tab=gaps brings that card into view.
  useEffect(() => { if (tab) document.getElementById(`plan-${tab}`)?.scrollIntoView({ block: "start" }); }, [tab]);
  return <ViewFrame ctx={ctx} name="Plan" eyebrow="Plan" title="What to do next." intro="Everything here is worked out from the questions you have answered in this course and the dates you enter. Nothing is guessed, and nothing leaves this browser.">
    <div className={styles.stack}>
      <TodayPlan ctx={ctx} />
      <div id="plan-gaps" className={styles.anchor}><GapFinder ctx={ctx} /></div>
      <div id="plan-readiness" className={styles.anchor}><ReadinessCard ctx={ctx} /></div>
      <Checklist ctx={ctx} />
      <TimetableCard ctx={ctx} />
      <section aria-labelledby="planned-heading">
        <h3 id="planned-heading" className={styles.sectionHeading}>Planned, not open yet</h3>
        <ComingSoonCards ctx={ctx} />
      </section>
    </div>
  </ViewFrame>;
}

const skillTabs = ["command-words", "graphs"] as const;
type SkillTab = (typeof skillTabs)[number];
const skillTab = (tab: string | undefined): SkillTab | undefined => skillTabs.find((item) => item === tab);

/**
 * Every screen of a board course: the course page and its lessons, paper practice, notes, the plan and the buying page.
 * It builds the study context once, so a screen never reads the address or the purchase itself.
 */
export function CourseScreens({ course, syllabus, target }: { course: Course; syllabus: Syllabus; target: StudyTarget }) {
  const { ctx, ready, access } = useCourseContext(course, syllabus);
  const view = target.view;
  let body: ReactNode;
  if (target.topic) body = <StudyTopic course={course} syllabus={syllabus} slug={target.topic} />;
  else if (view && !ready) body = <p className={study.loading} role="status">Checking your account…</p>;
  else if (view === "papers") body = <PapersView ctx={ctx} />;
  else if (view === "skills") body = <SkillsView ctx={ctx} tab={skillTab(target.tab)} />;
  else if (view === "notes") body = <NotesView ctx={ctx} />;
  else if (view === "plan") body = <PlanView ctx={ctx} tab={target.tab} />;
  else if (view === "buy") body = <BuyView ctx={ctx} />;
  else body = <>{ready && <PlanStrip ctx={ctx} access={access} />}<StudyCourse course={course} syllabus={syllabus} /></>;
  return <>
    <PurchaseReturn />
    {!target.topic && <StudyNav course={course} active={view} />}
    {body}
    <PracticeClock ctx={ctx} />
    <StudyDock userId={ctx.userId} />
  </>;
}

/**
 * A no-board package: its home and topics, plus the tools a package includes. Package tool links carry ?package=<id>&view=…,
 * and the tool runs against the package's own small syllabus.
 */
export function PackageScreens({ target }: { target: StudyTarget }) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [packages] = usePackages(userId);
  const pack = packages.find((item) => item.id === target.package);
  const access = usePackageAccess(pack);
  const view = target.view;
  const dock = <StudyDock userId={userId} />;

  let body: ReactNode;
  if (pack && access.status === "loading") body = <p className={study.loading} role="status">Checking your account…</p>;
  // Once checkout is open a package opens only what was paid for. Nothing paid: the whole package is locked.
  else if (pack && access.gated && access.coverage.covered.length === 0) body = <PackageLocked pack={pack} />;
  else if (pack && (view === "notes" || view === "plan" || view === "skills")) {
    const syllabus = packageSyllabus(pack);
    const ctx: StudyContext = { course: { board: "none", level: "package", subject: pack.subject }, syllabus, userId, mode: "package", can: (feature) => modeCan("package", feature) };
    body = <>
      {view === "notes" && <NotesView ctx={ctx} />}
      {view === "skills" && <SkillsView ctx={ctx} tab={skillTab(target.tab)} />}
      {view === "plan" && <PackagePlan ctx={ctx} name={pack.name} id={pack.id} tab={target.tab} />}
    </>;
  } else {
    // A topic added after buying is not in the purchase: it stays locked while the rest of the package opens.
    const lockedTopic = pack && access.gated && target.topic ? packageLeaves(pack).find((leaf) => leaf.slug === target.topic && !leaf.concepts.every((id) => access.covered.has(id))) : undefined;
    body = <>
      {pack && access.gated && !access.coverage.complete && <PackagePartialNotice pack={pack} coverage={access.coverage} />}
      {pack && lockedTopic
        ? <TopicLocked pack={pack} title={lockedTopic.title} />
        : <PackageView packageId={target.package ?? ""} topic={target.topic} addTopicsHref={studyHref({ view: "buy" })} />}
    </>;
  }
  return <><PurchaseReturn />{body}{dock}</>;
}

function PackagePlan({ ctx, name, id, tab }: { ctx: StudyContext; name: string; id: string; tab?: string }) {
  useEffect(() => { if (tab) document.getElementById(`plan-${tab}`)?.scrollIntoView({ block: "start" }); }, [tab]);
  return <>
    <Trail items={[{ name: "Exam prep", target: {} }, { name, target: { package: id } }, { name: "Your plan" }]} />
    <header className={base.hero}><span className="eyebrow">Package · {name}</span><h2>Where you stand.</h2><p>Worked out from the questions you have answered in this package. An estimate from your own practice, not a predicted grade.</p></header>
    <div className={styles.stack}>
      <div id="plan-gaps" className={styles.anchor}><GapFinder ctx={ctx} /></div>
      <div id="plan-readiness" className={styles.anchor}><ReadinessCard ctx={ctx} /></div>
    </div>
  </>;
}

/**
 * The buying page for a student who has not chosen a board yet (?view=buy with no course). The subject passes are shown for
 * Cambridge IGCSE, the first qualification, and the package library and builder work without a board.
 */
export function NoBoardBuy() {
  const course: Course = { board: "cambridge", level: "igcse", subject: "physics" };
  const syllabus = getStudySyllabus(course.subject, course.board, course.level);
  const { ctx, ready } = useCourseContext(course, syllabus ?? ({} as Syllabus));
  if (!syllabus) return null;
  if (!ready) return <p className={study.loading} role="status">Checking your account…</p>;
  return <><PurchaseReturn /><BuyView ctx={ctx} /><StudyDock userId={ctx.userId} /></>;
}
