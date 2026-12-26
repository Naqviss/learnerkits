import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ExamPrepPassCard, PricingPassCard } from "@/components/exam-prep/PassPlanCards";
import { examPrepSeo } from "@/lib/exam-prep/seo";

// The subject pass on the public pages: what is sold, for how much, and how to get to it. The clock is pinned (the offer ends on a fixed day).
const text = (node: React.ReactElement) => renderToStaticMarkup(node).replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();
beforeAll(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2027-01-15T12:00:00Z")); });
afterAll(() => { vi.useRealTimers(); });

describe("subject pass on the Exam Prep sales page", () => {
  it("says what a pass opens, what it costs during the offer and where to buy it", () => {
    const words = text(<ExamPrepPassCard />);
    expect(words).toContain("Subject pass");
    expect(words).toContain("Regular price $8 now $4");
    expect(words).toContain("Regular price $48 now $24");
    expect(words).toContain("Every subtopic of one subject, Chemistry or Physics");
    expect(words).toContain("Launch offer: 50% off until 30 June 2027.");
    expect(words).toContain("open “Plans and pricing”");
    expect(words).toContain("from Regular price $4 now $2 a month or Regular price $18 now $9 for 6 months");
  });
  it("shows the plain regular price once the offer has ended", () => {
    vi.setSystemTime(new Date("2027-07-02T12:00:00Z"));
    try {
      const html = renderToStaticMarkup(<ExamPrepPassCard />);
      expect(html).not.toContain("<del");
      expect(text(<ExamPrepPassCard />)).not.toContain("Launch offer");
      expect(text(<ExamPrepPassCard />)).toContain("$8");
      expect(text(<ExamPrepPassCard />)).toContain("$48 once");
    } finally { vi.setSystemTime(new Date("2027-01-15T12:00:00Z")); }
  });
});

describe("subject pass on the pricing page", () => {
  it("lists the pass and the package sizes with the launch prices", () => {
    const words = text(<PricingPassCard />);
    expect(words).toContain("Subject pass");
    expect(words).toContain("Regular price $8 now $4");
    expect(words).toContain("Starter $9, Standard $15, Full subject library $24 for 6 months");
    expect(words).toContain("Launch offer: 50% off until 30 June 2027.");
  });
});

describe("Exam Prep questions", () => {
  it("answer what a pass costs and what a package is, without claiming everything is free", () => {
    const all = examPrepSeo.faqs.map((item) => `${item.q} ${item.a}`).join(" ");
    expect(all).toContain("What does an Exam Prep subject pass cost");
    expect(all).toContain("$8 a month or $48 paid once until your exam");
    expect(all).toContain("Until 30 June 2027 a 50% launch offer applies");
    expect(all).toContain("$9, $15, $24 for 6 months");
    expect(examPrepSeo.faqs[0].a).toContain("A subject pass or a package opens the rest");
  });
});
