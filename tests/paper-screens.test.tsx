import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { PaperResult } from "@/components/exam-prep/study/papers/PaperResult";
import { PaperRun, type PaperItem } from "@/components/exam-prep/study/papers/PaperRun";
import { PapersView } from "@/components/exam-prep/study/papers/PapersView";
import { TimetableCard } from "@/components/exam-prep/study/plan/TimetableCard";
import { TodayPlan } from "@/components/exam-prep/study/plan/TodayPlan";
import { conceptLoaders, type ConceptId } from "@/lib/content/concepts";
import { getStudySyllabus } from "@/lib/content/syllabus";
import type { Feature } from "@/lib/study/access";
import type { StudyContext } from "@/lib/study/context";
import { answerQuestion, assemblePaper, finishSitting, startSitting, toggleFlag, type PaperSetup } from "@/lib/study/paperPractice";

// Screens rendered once on the server (no browser here): they must show the right words for each course and plan, and never NaN or undefined.

const restricted: Feature[] = ["paperPractice", "fullCourse", "checklist", "timetable"];
const ctxFor = (subject: "chemistry" | "physics", board: string, level: string, mode: "buyer" | "free" | "package" = "buyer"): StudyContext => ({
  course: { board, level, subject },
  syllabus: getStudySyllabus(subject, board, level)!,
  userId: "user-1",
  mode,
  can: (feature) => (mode === "buyer" ? true : mode === "free" ? !restricted.includes(feature) || feature === "timetable" || feature === "checklist" : !["paperPractice", "checklist", "timetable"].includes(feature)),
});
const clean = (html: string) => { expect(html).not.toMatch(/\bNaN\b|undefined|\[object/); return html; };
const load = (id: string) => conceptLoaders[id as ConceptId]();

describe("paper practice screen", () => {
  it("shows the setup, an empty history and the plain no-published-structure message for a course with none (Chemistry)", () => {
    const html = clean(renderToStaticMarkup(<PapersView ctx={ctxFor("chemistry", "cambridge", "igcse")} />));
    for (const text of ["Paper practice", "Sit a timed paper.", "Build a paper", "Paper style", "Multiple choice", "Structured written", "Practical skills", "Mixed", "The whole syllabus", "Units I choose", "20 marks", "40 marks", "60 marks", "Guide time", "My own time", "Untimed", "Core only", "Your previous papers", "No papers yet"]) expect(html, text).toContain(text);
    expect(html).toContain("has not been added to LearnerKits yet");
    expect(html).toContain("not an official paper");
    expect(html).not.toContain("<h3>The published paper structure</h3>");
    expect(html).not.toContain("From the specification");
    expect(html).toContain("one-minute-a-mark");
  });
  it("shows the verified published structure for a Physics course that has one", () => {
    const html = clean(renderToStaticMarkup(<PapersView ctx={ctxFor("physics", "cambridge", "as")} />));
    expect(html).toContain("<h3>The published paper structure</h3>");
    expect(html).toContain("Multiple Choice");
    expect(html).toContain("1 h 15 min");
    expect(html).toContain("40 marks");
    expect(html).toContain("Official specification");
    expect(html).not.toContain("has not been added to LearnerKits yet");
    // Physics has no Core and Supplement toggle at AS Level.
    expect(html).not.toContain("Core only");
  });
  it("offers the Core and Supplement choice on Cambridge IGCSE Physics", () => {
    expect(renderToStaticMarkup(<PapersView ctx={ctxFor("physics", "cambridge", "igcse")} />)).toContain("Core only");
  });
  it("is closed behind the subject pass for a student without paper practice", () => {
    const html = renderToStaticMarkup(<PapersView ctx={ctxFor("chemistry", "cambridge", "igcse", "free")} />);
    expect(html).toContain("Part of a subject pass");
    expect(html).not.toContain("Build a paper");
  });

  it("runs a paper: clock, navigator, flag, one question per card, and no hints", async () => {
    const syllabus = getStudySyllabus("physics", "cambridge", "igcse")!;
    const setup: PaperSetup = { kind: "mixed", units: [], marks: 20, timing: { mode: "guide" }, seed: 99, supplement: true };
    const built = await assemblePaper({ syllabus, setup, load });
    let sitting = startSitting(setup, built, Date.now() - 5 * 60_000);
    const items: PaperItem[] = [];
    for (const pq of sitting.questions) items.push({ pq, question: (await load(pq.concept)).questions.find((question) => question.id === pq.id)! });
    sitting = toggleFlag(answerQuestion(sitting, sitting.questions[0].id, { score: 1, max: sitting.questions[0].marks }, Date.now()), sitting.questions[1].id);
    const html = clean(renderToStaticMarkup(<PaperRun sitting={sitting} items={items} onAnswer={() => {}} onFlag={() => {}} onMove={() => {}} onFinish={() => {}} onDiscard={() => {}} />));
    expect(html).toContain('aria-label="Question navigator"');
    expect(html).toContain('role="timer"');
    expect(html).toMatch(/Time left<\/span><b>\d+:\d\d<\/b>/);
    expect(html).toContain("Flag for review");
    expect(html).toContain("Question 1 of " + items.length);
    expect(html).toContain("Question 1, ");
    expect(html).toContain("flagged for review");
    // Every card but the first is hidden; none shows a hint button or a retry button.
    expect(html.match(/<div hidden="">/g)).toHaveLength(items.length - 1);
    expect(html).not.toContain("Show a hint");
    expect(html).toContain("Finish the paper");
    // The question answered before the "reload" is a summary, not a fresh card.
    expect(html).toContain("you answered this before the page was reloaded");
    expect(html.match(/data-question="/g)).toHaveLength(items.length - 1);
  });

  it("shows results: marks, percentage, time, unit breakdown, lost questions with explanations and topics to practise", async () => {
    const ctx = ctxFor("chemistry", "cambridge", "igcse");
    const setup: PaperSetup = { kind: "mixed", units: [], marks: 20, timing: { mode: "custom", minutes: 15 }, seed: 5, supplement: true };
    const built = await assemblePaper({ syllabus: ctx.syllabus, setup, load });
    let sitting = startSitting(setup, built, 1_000_000);
    const items: PaperItem[] = [];
    for (const pq of sitting.questions) items.push({ pq, question: (await load(pq.concept)).questions.find((question) => question.id === pq.id)! });
    sitting = answerQuestion(sitting, sitting.questions[0].id, { score: sitting.questions[0].marks, max: sitting.questions[0].marks }, 1_000_100);
    sitting = finishSitting(sitting, 1_000_000 + 7 * 60_000 + 30_000);
    const html = clean(renderToStaticMarkup(<PaperResult ctx={ctx} sitting={sitting} items={items} onDone={() => {}} onAgain={() => {}} />));
    expect(html).toContain("Your marks");
    expect(html).toContain(`${sitting.questions[0].marks} / ${built.marks}`);
    expect(html).toContain("7 min 30 s of 15 min");
    expect(html).toContain("1 of " + items.length + " questions");
    expect(html).toContain("By unit");
    expect(html).toContain("Where you lost marks");
    expect(html).toContain("Not answered");
    expect(html).toContain("Practise these topics");
    expect(html).toContain("href=\"/en/exam-prep?board=cambridge&amp;level=igcse&amp;subject=chemistry&amp;topic=");
    expect(html).toContain("not an official paper and not a predicted grade");
    expect(html).toContain("Sit another paper");
    expect(html).toContain("Sit this paper again");
  });
});

describe("exam timetable card", () => {
  it("explains that the dates are the student's own and shows the empty state and the form", () => {
    const html = clean(renderToStaticMarkup(<TimetableCard ctx={ctxFor("chemistry", "cambridge", "igcse")} />));
    for (const text of ["Exam timetable", "Your own dates", "does not publish or check exam dates", "No exams added yet", "Add an exam", "Subject", "Paper", "Date", "Start time", "Note", "Add exam"]) expect(html, text).toContain(text);
    expect(html).toContain('value="Chemistry"');
    expect(html).not.toContain("Past exams");
  });
  it("defaults the subject to the course's subject", () => {
    expect(renderToStaticMarkup(<TimetableCard ctx={ctxFor("physics", "cambridge", "as")} />)).toContain('value="Physics"');
  });
  it("renders nothing for a plan without the timetable (a no-board package)", () => {
    expect(renderToStaticMarkup(<TimetableCard ctx={ctxFor("chemistry", "cambridge", "igcse", "package")} />)).toBe("");
  });
});

describe("today's plan", () => {
  it("starts a new student on the first subtopic and says what it cannot know yet", () => {
    const html = clean(renderToStaticMarkup(<TodayPlan ctx={ctxFor("chemistry", "cambridge", "igcse")} />));
    expect(html).toContain("Today’s plan");
    expect(html).toContain("Continue");
    expect(html).toContain("not answered any questions yet");
    expect(html).toContain("Add an exam date");
    expect(html.match(/<li class="[^"]*planItem/g)).toHaveLength(1);
  });
  it("works for Physics, and a free student is limited to the subtopics they can open", () => {
    const free = renderToStaticMarkup(<TodayPlan ctx={ctxFor("physics", "cambridge", "igcse", "free")} />);
    expect(free).toContain("Continue");
    expect(free).toContain(getStudySyllabus("physics", "cambridge", "igcse")!.tree[0].children![0].title);
  });
  it("takes the weak list as a prop", () => {
    const ctx = ctxFor("chemistry", "cambridge", "igcse");
    expect(clean(renderToStaticMarkup(<TodayPlan ctx={ctx} weak={[{ slug: "not-in-this-course", score: 90, state: "shaky" }]} />))).toContain("Continue");
  });
});
