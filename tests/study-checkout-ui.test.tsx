import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { BuyView } from "@/components/exam-prep/study/buy/BuyView";
import { PackageLocked, PackagePartialNotice, TopicLocked } from "@/components/exam-prep/study/buy/PackageLock";
import { SavedPackages } from "@/components/exam-prep/study/buy/PackageLibrary";
import { getStudySyllabus } from "@/lib/content/syllabus";
import { modeCan, type StudyMode } from "@/lib/study/access";
import type { StudyContext } from "@/lib/study/context";
import type { StudyPackage } from "@/lib/study/packages";
import { sittingsFrom } from "@/lib/study/sittings";

// The buy screens with checkout open. The browser-only hooks (is checkout open, what has this student bought) are replaced,
// so the first render of each screen can be read as HTML. What the buttons do when pressed is covered by tests/study-billing.test.ts.

const mocks = vi.hoisted(() => ({ availability: { status: "closed", sandbox: false } as { status: string; sandbox: boolean }, rows: [] as unknown[], premium: "free" }));
vi.mock("@/lib/billing/premium", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/billing/premium")>()), usePremium: () => mocks.premium }));
vi.mock("@/lib/study/checkout", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/study/checkout")>()), useCheckoutAvailability: () => mocks.availability }));
vi.mock("@/lib/study/entitlements", () => ({ useStudyEntitlements: () => ({ status: "ready", rows: mocks.rows, refresh: async () => mocks.rows }) }));

const text = (markup: string) => markup.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
const ctxFor = (subject: "chemistry" | "physics", mode: StudyMode = "free"): StudyContext => ({
  course: { board: "cambridge", level: "igcse", subject }, syllabus: getStudySyllabus(subject, "cambridge", "igcse")!, userId: "student-1", mode, can: (feature) => modeCan(mode, feature),
});
const pass = (over: Record<string, unknown> = {}) => ({ kind: "pass", billing: "once", subject: "chemistry", board: "cambridge", level: "igcse", package_size: null, package_name: null, topics: null, status: "active", starts_at: "2026-12-01T00:00:00Z", ends_at: "2099-06-30T23:59:59Z", ...over });
const saved = (ids: string[]): StudyPackage => ({ id: "my-plan", name: "My plan", subject: "chemistry", conceptIds: ids, custom: true, createdAt: "2026-12-01T00:00:00Z" });
// Real concept ids: a package keeps only topics that exist (lib/study/packages.ts cleanConceptIds).
const topics = ["states-of-matter", "gas-behaviour", "diffusion", "elements-compounds-mixtures", "separation-methods", "chromatography", "atomic-structure"];

// The prices on these screens depend on the launch offer's end date, so the clock is pinned to a day inside the offer.
beforeAll(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2027-01-15T12:00:00Z")); });
afterAll(() => { vi.useRealTimers(); });
beforeEach(() => { mocks.availability = { status: "closed", sandbox: false }; mocks.rows = []; mocks.premium = "free"; });

describe("buy page with checkout closed", () => {
  it("still says nothing is charged and shows a disabled button", () => {
    const page = renderToStaticMarkup(<BuyView ctx={ctxFor("chemistry")} />);
    expect(page).toMatch(/<button[^>]*disabled[^>]*>Checkout opens soon<\/button>/);
    expect(text(page)).toContain("Nothing is charged.");
    expect(text(page)).not.toContain("Secure payment by Paddle");
  });
});

describe("buy page with checkout open", () => {
  beforeEach(() => { mocks.availability = { status: "open", sandbox: false }; });
  const page = () => renderToStaticMarkup(<BuyView ctx={ctxFor("chemistry")} />);

  it("offers a payment button instead of 'Checkout opens soon', and no longer says nothing is charged", () => {
    const markup = page();
    expect(markup).toContain("Continue to payment");
    expect(markup).not.toContain("Checkout opens soon");
    expect(text(markup)).not.toContain("Purchases are not open yet.");
    expect(text(markup)).toContain("Secure payment by Paddle");
    expect(text(markup)).not.toContain("Nothing is charged.");
  });

  it("asks which exam the one-time pass is for and shows the day access stops", () => {
    const markup = page();
    const options = sittingsFrom("cambridge", new Date(), 4);
    expect(markup).toContain("Which exam is this pass for?");
    expect((markup.match(/name="sitting"/g) ?? []).length).toBe(options.length);
    expect(text(markup)).toContain(`${options[0].label} Access ends`);
    // Nothing is chosen for the student, so the payment button waits for a choice.
    expect(markup).toMatch(/<button[^>]*disabled[^>]*>Continue to payment<\/button>/);
    expect(text(markup)).toContain("Choose your exam sitting above to continue.");
  });

  it("says when Paddle is in test mode", () => {
    expect(text(page())).not.toContain("Test mode.");
    mocks.availability = { status: "open", sandbox: true };
    expect(text(page())).toContain("Test mode. Payments on this site go through Paddle’s test system");
  });
});

describe("a LearnerKits Premium subscriber", () => {
  it("is told there is nothing to buy, and cannot start a payment", () => {
    mocks.availability = { status: "open", sandbox: false };
    mocks.premium = "premium";
    const markup = renderToStaticMarkup(<BuyView ctx={ctxFor("chemistry", "buyer")} />);
    expect(markup).toMatch(/<button[^>]*disabled[^>]*>Continue to payment<\/button>/);
    expect(text(markup)).toContain("Your LearnerKits Premium plan already includes everything a subject pass adds, so there is nothing to buy.");
  });
});

describe("a student who already has a pass", () => {
  beforeEach(() => { mocks.availability = { status: "open", sandbox: false }; mocks.rows = [pass()]; });
  const page = () => renderToStaticMarkup(<BuyView ctx={ctxFor("chemistry", "buyer")} />);

  it("sees what they bought and when it ends", () => {
    const words = text(page());
    expect(words).toContain("What you have bought");
    expect(words).toContain("Chemistry subject pass, open until 30 June 2099");
    expect(words).toContain("Receipts and billing");
    expect(words).toContain("You have a Chemistry subject pass, so every Chemistry subtopic and study tool is open to you.");
  });

  it("cannot add that pass again, but can still add the other subject", () => {
    const markup = page();
    expect(markup).toMatch(/<button[^>]*disabled[^>]*>You have this pass<\/button>/);
    expect(markup).not.toContain("Add Chemistry pass");
    expect(markup).toContain("Add Physics pass");
    expect(text(markup)).toContain("You have this pass · open until 30 June 2099");
  });

  it("has nothing left to pay for when the only chosen subject is owned", () => {
    const markup = page();
    expect(text(markup)).toContain("Add a subject pass to see the price.");
    expect(markup).toMatch(/<button[^>]*disabled[^>]*>Continue to payment<\/button>/);
  });

  it("does not treat an ended pass as owned", () => {
    mocks.rows = [pass({ ends_at: "2020-06-30T23:59:59Z" })];
    const markup = renderToStaticMarkup(<BuyView ctx={ctxFor("chemistry")} />);
    // The chosen subject goes back into the basket: it is for sale again.
    expect(markup).toContain("Remove Chemistry pass");
    expect(text(markup)).not.toContain("You have this pass");
    expect(text(markup)).not.toContain("What you have bought");
  });
});

describe("package locks", () => {
  it("locks a package nothing was paid for and shows the price for its size", () => {
    mocks.availability = { status: "open", sandbox: false };
    const words = text(renderToStaticMarkup(<PackageLocked pack={saved(topics.slice(0, 3))} />));
    expect(words).toContain("Unlock this package");
    expect(words).toContain("It holds 3 topics.");
    expect(words).toContain("Starter package, up to 5 topics.");
    expect(words).toContain("Buy this package · $9");
    expect(words).toContain("$9 for 6 months");
    expect(words).toContain("$2 a month");
  });

  it("prices a bigger package at the bigger size", () => {
    const words = text(renderToStaticMarkup(<PackageLocked pack={saved(topics)} />));
    expect(words).toContain("Standard package, 6 to 12 topics.");
    expect(words).toContain("Buy this package · $15");
  });

  it("says how much of a partly paid package is open, and names what is locked", () => {
    const words = text(renderToStaticMarkup(<PackagePartialNotice pack={saved(topics.slice(0, 3))} coverage={{ covered: [topics[0]], missing: [topics[1], topics[2]], complete: false }} />));
    expect(words).toContain("1 of 3 topics are paid for");
    expect(words).toContain("The other 2 stay locked");
    expect(words).toContain("Buy the package as it is · $9");
  });

  it("locks one topic added after buying", () => {
    const words = text(renderToStaticMarkup(<TopicLocked pack={saved(topics.slice(0, 1))} title="Kinetics" />));
    expect(words).toContain("Kinetics is not in your purchase");
  });

  it("offers Buy on a saved package only when checkout is open", () => {
    mocks.availability = { status: "closed", sandbox: false };
    expect(renderToStaticMarkup(<SavedPackages ctx={ctxFor("chemistry")} billing="once" />)).not.toContain("Buy $");
  });
});
