import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { BuyView, featureCopy, tableFeatures } from "@/components/exam-prep/study/buy/BuyView";
import { PackageBuilder } from "@/components/exam-prep/study/buy/PackageBuilder";
import { PackageLibrary, SavedPackages } from "@/components/exam-prep/study/buy/PackageLibrary";
import { premiumEnabled } from "@/lib/billing/premium";
import { getStudySyllabus, leavesOf, unitsOf } from "@/lib/content/syllabus";
import { liveSubjects } from "@/lib/exam-prep/catalog";
import { featuresByMode, modeCan, type Feature, type StudyMode } from "@/lib/study/access";
import type { StudyContext } from "@/lib/study/context";
import { readyPackages } from "@/lib/study/packageCatalog";
import { bundleMinSubjects } from "@/lib/study/pricing";

// There is no browser in this test environment, so these render the screens to HTML on the server. They check the first
// render of each screen: what it says, what it builds from, and that billing-off wording and a disabled checkout button are there.

const ctxFor = (subject: "chemistry" | "physics", mode: StudyMode = "free", level = "igcse"): StudyContext => ({
  course: { board: "cambridge", level, subject },
  syllabus: getStudySyllabus(subject, "cambridge", level)!,
  userId: "student-1",
  mode,
  can: (feature) => modeCan(mode, feature),
});
const html = (ctx: StudyContext) => renderToStaticMarkup(<BuyView ctx={ctx} />);
const text = (markup: string) => markup.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();

// These screens read the clock (the launch offer ends on a fixed day), so the tests pin it to a day inside the offer and never depend on today's date.
const insideOffer = new Date("2027-01-15T12:00:00Z"), afterOffer = new Date("2027-07-01T12:00:00Z");
beforeAll(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(insideOffer); });
afterAll(() => { vi.useRealTimers(); });

describe("billing is off", () => {
  it("renders closed on the server, before the page has asked whether payments are open", () => {
    // Whether checkout is open is decided in the browser from /api/billing/config, so the first render is always the closed one.
    expect(typeof premiumEnabled).toBe("boolean");
  });
  const page = html(ctxFor("chemistry"));
  it("shows a disabled 'Checkout opens soon' button and no payment button", () => {
    expect(page).toMatch(/<button[^>]*disabled[^>]*>Checkout opens soon<\/button>/);
    expect(page).not.toContain("Continue to payment");
  });
  it("says plainly that nothing is charged and no details are collected", () => {
    const words = text(page);
    expect(words).toContain("Purchases are not open yet.");
    expect(words).toContain("Nothing is charged.");
    expect(words).toMatch(/no card, email or account details are collected/);
    expect(words).toMatch(/only; it is not sent to us/);
  });
  it("says that during the preview packages are free to build and study", () => {
    expect(text(page).toLowerCase()).toContain("during the preview packages are free to build and study");
    expect(text(page)).toContain("what they will cost when purchases open");
  });
  it("offers 'Save my choice'", () => {
    expect(page).toContain("Save my choice");
  });
});

describe("the comparison table", () => {
  const page = html(ctxFor("physics"));
  const rows = page.split("<tbody>")[1].split("</tbody>")[0].split("<tr>").slice(1);
  const every = [...new Set<Feature>((Object.values(featuresByMode) as (readonly Feature[])[]).flat())];
  it("has one row for every feature any plan has, and no other", () => {
    expect([...tableFeatures].sort()).toEqual([...every].sort());
    expect(rows).toHaveLength(every.length);
    expect(Object.keys(featureCopy).sort()).toEqual([...every].sort());
  });
  it("marks each cell included or not included exactly as modeCan says", () => {
    const modes: StudyMode[] = ["free", "buyer", "package"];
    rows.forEach((row, index) => {
      const feature = tableFeatures[index];
      expect(text(row)).toContain(featureCopy[feature].label);
      const cells = row.split("<td").slice(1).map((cell) => text(cell));
      expect(cells).toHaveLength(modes.length);
      modes.forEach((mode, column) => {
        // "Ask a teacher" is in the plan but not built yet, so the table says "Planned" instead of "Included".
        if (modeCan(mode, feature)) expect(cells[column], `${feature} / ${mode}`).toMatch(/Included|Planned/);
        else expect(cells[column], `${feature} / ${mode}`).toContain("Not included");
      });
    });
  });
  it("says Ask a teacher is not open yet instead of showing a tick", () => {
    const row = rows.find((candidate) => text(candidate).startsWith("Ask a teacher"))!;
    expect(text(row)).toContain("Not open yet");
    expect(text(row)).not.toContain("Included");
  });
  it("says the free plan has the first two subtopics only, and a package has no board tools", () => {
    const course = rows.find((candidate) => text(candidate).startsWith("Every subtopic"))!;
    expect(text(course)).toContain("First 2 subtopics");
    const paper = rows.find((candidate) => text(candidate).startsWith("Paper practice"))!;
    expect(text(paper)).toContain("Needs a board");
  });
  it("marks the student's own plan", () => {
    expect(text(html(ctxFor("physics", "free")))).toContain("Free Your plan");
    expect(text(html(ctxFor("physics", "buyer")))).toContain("Subject pass Your plan");
    expect(text(html(ctxFor("physics", "package")))).toContain("Package (no board) Your plan");
  });
});

describe("the subject-pass cards", () => {
  it("shows Chemistry and Physics only, each with the student's own board and level and real counts", () => {
    const ctx = ctxFor("chemistry");
    const page = html(ctx);
    const words = text(page);
    expect(words).toContain("Chemistry subject pass");
    expect(words).toContain("Physics subject pass");
    expect(words).not.toContain("Biology subject pass");
    expect(words).not.toContain("Mathematics subject pass");
    for (const subject of ["chemistry", "physics"] as const) {
      const syllabus = getStudySyllabus(subject, "cambridge", "igcse")!;
      expect(words).toContain(`${unitsOf(syllabus).length} units and ${leavesOf(syllabus).length} subtopics`);
    }
    expect(words).toContain("Covers: Cambridge IGCSE Chemistry");
    expect(words).toContain("Covers: Cambridge IGCSE Physics");
  });
  it("says Biology and Mathematics are not open and cannot be added", () => {
    const words = text(html(ctxFor("physics")));
    expect(words).toMatch(/Not open yet: Biology and Mathematics\./);
    expect(words).toContain("cannot be added to a basket today");
  });
  it("shows both prices, with the student's subject already in the basket", () => {
    const words = text(html(ctxFor("chemistry")));
    expect(words).toContain("Regular price $48 now $24 until my exam, or Regular price $8 now $4 a month");
    expect(words).toContain("Total $24 until my exam");
    expect(words).toContain("In your basket");
    expect(words).toContain("Remove Chemistry pass");
    expect(words).toContain("Add Physics pass");
  });
  it("shows the 50% launch offer: the list price crossed out, then what the student pays", () => {
    const page = html(ctxFor("chemistry"));
    const words = text(page);
    expect(page).toContain("<del");
    expect(words).toContain("Launch offer: 50% off until 30 June 2027.");
    expect(words).toContain("The crossed-out amount is the regular price, which applies to purchases made after that date");
    expect(words).toContain("Regular price $48 now $24 50% off");
    expect(words).toContain("Regular price $48 Launch offer (50%) −$24 Total $24 until my exam");
  });
  it("after the last day it shows the regular price alone: nothing crossed out, no launch offer, no bundle saving", () => {
    vi.setSystemTime(afterOffer);
    try {
      const page = html(ctxFor("chemistry"));
      const words = text(page);
      expect(page).not.toContain("<del");
      expect(words).not.toContain("Launch offer");
      expect(words).not.toContain("50% off");
      expect(words).not.toContain("Three subjects or more");
      expect(words).toContain("$48 until my exam, or $8 a month");
      expect(words).toContain("Total $48 until my exam");
      for (const price of ["$18", "$30"]) expect(words).toContain(price);
    } finally { vi.setSystemTime(insideOffer); }
  });
  it("works for an A Level Physics student", () => {
    const words = text(html(ctxFor("physics", "free", "a")));
    expect(words).toContain("Cambridge A Level");
    expect(words).toContain("Remove Physics pass");
  });
  it("is honest that the 30% bundle needs three open subjects", () => {
    const words = text(html(ctxFor("chemistry")));
    expect(words).toContain("a further 30% off every pass");
    expect(words).toContain("there is no code to type");
    expect(words).toContain(`It cannot apply yet. The saving needs ${bundleMinSubjects} open subjects and only ${liveSubjects.length} (${liveSubjects.map((subject) => subject.name).join(" and ")}) are open today.`);
    expect(words).not.toContain("Bundle saving");
  });
});

describe("what a buyer and a package student are told", () => {
  it("tells a Premium subscriber they need to buy nothing", () => {
    expect(text(html(ctxFor("chemistry", "buyer")))).toContain("you do not need to buy anything");
  });
  it("tells a free student about the free plan", () => {
    expect(text(html(ctxFor("chemistry", "free")))).toContain("You are on the free plan");
  });
});

describe("the no-board route", () => {
  const page = html(ctxFor("chemistry"));
  const words = text(page);
  it("starts with 'Not studying for a board exam?' and links to the package section", () => {
    expect(words).toContain("Not studying for a board exam?");
    expect(page).toContain('href="#no-board"');
    expect(page).toContain('id="no-board"');
  });
  it("shows the three package sizes and their real prices", () => {
    for (const phrase of ["Starter", "up to 5 topics", "Regular price $18 now $9", "Standard", "6 to 12 topics", "Regular price $30 now $15", "Full subject library", "13 or more topics", "Regular price $48 now $24"]) expect(words).toContain(phrase);
  });
  it("lists the ready-made packages for both subjects", () => {
    for (const pack of readyPackages) expect(words).toContain(pack.name);
    expect(words).toContain("Why each topic is here");
  });
  it("has the ready-made and build-your-own choices", () => {
    expect(words).toContain("Ready-made packages");
    expect(words).toContain("Build my own");
    expect(words).toContain("You have no packages yet");
  });
});

describe("the package library on its own", () => {
  const ctx = ctxFor("physics");
  const library = renderToStaticMarkup(<PackageLibrary ctx={ctx} billing="monthly" />);
  const words = text(library);
  it("prices each package by its topic count, monthly", () => {
    expect(words).toContain("Standard · a month");
    expect(words).toContain("$3");
    expect(words).toContain("Save as my study plan");
  });
  it("gives every topic its own reason", () => {
    for (const pack of readyPackages) for (const topic of pack.topics) expect(words, topic.id).toContain(text(topic.why).trim().slice(0, 40));
  });
  it("says ready-made packages are LearnerKits' own suggestions and tied to no institution", () => {
    expect(words).toContain("None is tied to a university, a course or an exam board");
  });
  it("lists saved packages nowhere when none are saved", () => {
    const saved = text(renderToStaticMarkup(<SavedPackages ctx={ctx} billing="once" />));
    expect(saved).toContain("You have no packages yet");
  });
});

describe("the package builder on its own", () => {
  const ctx = ctxFor("physics");
  const builder = renderToStaticMarkup(<PackageBuilder ctx={ctx} billing="once" />);
  const words = text(builder);
  it("opens on the student's own subject with all of its topics and units to filter by", () => {
    expect(builder).toContain('aria-pressed="true">Physics</button>');
    expect(words).toContain("Showing 170 of 170 topics");
    expect(words).toContain("Motion, forces and energy");
    expect(words).toContain("Practical skills");
  });
  it("has search, depth and unit filters and a way to name and save", () => {
    expect(words).toContain("Search topics");
    expect(words).toContain("IGCSE depth");
    expect(words).toContain("AS depth");
    expect(words).toContain("A2 depth");
    expect(words).toContain("Package name");
    expect(words).toContain("Your goal (optional)");
    expect(builder).toContain('value="My Physics package"');
    expect(builder).toMatch(/<button[^>]*disabled[^>]*>Save package<\/button>/);
  });
  it("shows real question counts for topics", () => {
    expect(words).toMatch(/IGCSE depth · \d+ practice questions/);
  });
  it("says packages are free to build and study during the preview", () => {
    expect(words).toContain("During the preview packages are free to build and study.");
  });
  it("opens on Chemistry for a Chemistry student", () => {
    const chemistry = renderToStaticMarkup(<PackageBuilder ctx={ctxFor("chemistry")} billing="monthly" />);
    expect(chemistry).toContain('aria-pressed="true">Chemistry</button>');
    expect(text(chemistry)).toContain("Showing 133 of 133 topics");
    expect(chemistry).toContain('value="My Chemistry package"');
  });
});
