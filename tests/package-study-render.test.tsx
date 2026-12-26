import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { conceptMeta, type ConceptId } from "@/lib/content/concepts";
import { MyPackages } from "@/components/exam-prep/study/package/MyPackages";
import { PackageHome } from "@/components/exam-prep/study/package/PackageHome";
import { PackageTopicPage } from "@/components/exam-prep/study/package/PackageTopicPage";
import { PackageView } from "@/components/exam-prep/study/package/PackageView";
import type { StudyPackage } from "@/lib/study/packages";

// Server-render smoke tests: there is no DOM in these tests, so they check what each screen puts on the page for a first visit
// (no saved answers). Clicking, focus and saving were checked in a browser while building.

const title = (id: string) => conceptMeta[id as ConceptId].title;
const make = (over: Partial<StudyPackage>): StudyPackage => ({ id: "demo", name: "Demo package", subject: "chemistry", conceptIds: [], custom: true, createdAt: "2026-01-01T00:00:00.000Z", ...over });
const chemistry = make({ name: "University Chemistry bridge", goal: "Finish before the March labs", conceptIds: ["atomic-structure", "ionic-bonding", "carboxylic-acids-esters", "as-carboxylic-acids-esters"] });
const physics = make({ id: "phys-demo", name: "Mechanics first", subject: "physics", conceptIds: ["phy-measurement-si-units", "phy-scalars-vectors", "phy-density"] });
const home = (pack: StudyPackage, extra: object = {}) => renderToStaticMarkup(<PackageHome pack={pack} userId={null} onDelete={() => undefined} {...extra} />);
const topic = (pack: StudyPackage, slug: string) => renderToStaticMarkup(<PackageTopicPage pack={pack} slug={slug} userId={null} />);

describe("package home", () => {
  it("shows the name, goal, topics in order and the no-board note for a Chemistry package", () => {
    const html = home(chemistry, { addTopicsHref: "/en/exam-prep?view=buy" });
    expect(html).toContain("University Chemistry bridge");
    expect(html).toContain("Your goal: Finish before the March labs");
    expect(html).toContain("Chemistry · no exam board");
    expect(html.indexOf(title("atomic-structure"))).toBeLessThan(html.indexOf(title("ionic-bonding")));
    expect(html).toContain("Start the first lesson");
    expect(html).toContain("Board paper practice, a board checklist or board exam dates. Those need a board.");
    expect(html).toContain("/en/exam-prep?view=buy");
    expect(html).toContain("0 of 4 topics finished");
  });
  it("links each topic and each tool inside the package, never to a board", () => {
    const html = home(chemistry);
    expect(html).toContain("package=demo");
    expect(html).toContain("topic=atomic-structure");
    expect(html).toContain("topic=carboxylic-acids-and-esters-2");
    for (const link of html.match(/href="[^"]*"/g) ?? []) expect(link).not.toMatch(/board=(?!all)/);
    for (const tool of ["Notes", "Command words", "Gap finder", "Graph skills", "Readiness"]) expect(html).toContain(tool);
    expect(html).toContain("view=notes");
  });
  it("offers the edit controls: rename, goal and delete", () => {
    const html = home(chemistry);
    expect(html).toContain("Package name");
    expect(html).toContain("Goal (optional)");
    expect(html).toContain("Delete this package…");
    expect(html).toContain("Reorder or remove");
    expect(html).not.toContain("Yes, delete package");
  });
  it("works for a Physics package", () => {
    const html = home(physics);
    expect(html).toContain("Physics · no exam board");
    for (const id of physics.conceptIds) expect(html).toContain(title(id));
    expect(html).toContain("package=phys-demo");
    expect(html).not.toContain("Chemistry · no exam board");
  });
  it("says so when saved topics can no longer be opened", () => {
    expect(home(make({ conceptIds: ["not-a-concept"] }))).toContain("None of the topics saved in this package can be opened any more");
    expect(home(make({ conceptIds: ["atomic-structure", "not-a-concept"] }))).toContain("1 saved topic");
    expect(home(make({ subject: "physics", conceptIds: ["phy-density", "atomic-structure"] }))).toContain("1 saved topic");
  });
  it("tells the student when the address asked for a topic that is not in the package", () => {
    expect(home(chemistry, { topicMissing: true })).toContain("That topic is not in this package");
    expect(home(chemistry)).not.toContain("That topic is not in this package");
  });
  it("does not make up a goal", () => {
    const html = home(make({ conceptIds: ["atomic-structure"] }));
    expect(html).toContain("No goal written yet");
  });
});

describe("package topic page", () => {
  it("shows one topic with the package's topics beside it and previous and next", () => {
    const html = topic(physics, "scalars-and-vectors");
    expect(html).toContain(`<h2>${title("phy-scalars-vectors")}</h2>`);
    expect(html).toContain("topic 2 of 3");
    expect(html).toContain("Loading this lesson");
    expect(html).toContain(title("phy-measurement-si-units"));
    expect(html).toContain(title("phy-density"));
    expect(html).toContain("← Package home");
    expect(html).toContain("package=phys-demo");
  });
  it("gives the first topic a next button and no previous one, and the last topic a way back home", () => {
    const first = topic(chemistry, "atomic-structure");
    expect(first).toContain("Previous and next topic");
    expect(first).toContain("Ions and ionic bonding →");
    expect(first).not.toContain("←&nbsp;");
    const last = topic(chemistry, "carboxylic-acids-and-esters-2");
    expect(last).toContain("AS level");
    expect(last).toContain("Back to package home →");
  });
  it("renders nothing for a topic that is not in the package", () => {
    expect(topic(chemistry, "nope")).toBe("");
  });
});

describe("package view and my packages", () => {
  it("says a package is missing, with a link back to Exam Prep", () => {
    const html = renderToStaticMarkup(<PackageView packageId="gone" />);
    expect(html).toContain("We could not find that package");
    expect(html).toContain('href="/en/exam-prep"');
  });
  it("shows an empty state that points to the buy screen when there are no packages", () => {
    const html = renderToStaticMarkup(<MyPackages userId={null} buyHref="/en/exam-prep?board=cambridge&level=igcse&subject=chemistry&view=buy" />);
    expect(html).toContain("You have no packages yet");
    expect(html).toContain("view=buy");
    expect(renderToStaticMarkup(<MyPackages userId={null} />)).not.toContain("<a ");
  });
});
