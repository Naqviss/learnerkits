// What Exam Prep costs. The prices are the ones in docs/paddle-catalog.md (US dollars).
// Pure functions with no React or browser code, so they are unit-tested (tests/study-pricing.test.ts).
// Nothing here charges anyone: Paddle takes the payment (lib/billing/study.ts), and this file only works out what a choice costs.
//
// Every price is listed at twice what a student pays, and a 50 % launch offer takes half off until launchEndsOn. Paddle holds the REGULAR
// (list) prices and a discount the server adds to every Exam Prep cart while the offer runs (lib/billing/study.ts), so the amount charged is
// the launch price shown here. After the last day of the offer new purchases are charged the regular price, with no discount; a monthly plan
// bought during the offer keeps its discount for as long as it runs.

/**
 * How a student pays. "once" is a single payment: "until my exam" for a subject pass, "6 months" for a no-board package.
 * "monthly" renews every month.
 */
export type Billing = "once" | "monthly";
export const billings: readonly Billing[] = ["once", "monthly"];

/** The launch offer: this much comes off every Exam Prep list price. Our server applies it to every cart; there is no code to type. */
export const launchPercent = 50;

/** The last day of the launch offer, inclusive (UTC). After it new purchases pay the regular price; this is the one place to change the date. */
export const launchEndsOn = "2027-06-30";

/** True while the launch offer runs. The server decides what to charge from its own clock; screens read lib/study/launch.ts. */
export const launchActive = (now: Date = new Date()): boolean => now.getTime() <= Date.parse(`${launchEndsOn}T23:59:59.999Z`);

/**
 * What a student pays for a list price, in whole cents: half of it while the launch offer runs, the regular price after. The `offer` flag
 * (true while the offer runs) is passed in so these functions stay pure and a screen and the server can agree on it.
 */
export const launchCents = (listCents: number, offer = true): number => (offer ? listCents - Math.round((listCents * launchPercent) / 100) : listCents);

/** Prices are whole US cents, so sums and percentages stay exact. These are LIST prices, the amounts set in Paddle; students pay launchCents() of them. */
export const subjectPassListCents: Record<Billing, number> = { once: 4800, monthly: 800 };

/** The bundle saving: a further 30 % off every subject pass once the student takes three or more subjects. Our server applies it; there is no code to type. */
export const bundleMinSubjects = 3;
export const bundlePercent = 30;
/** The one discount Paddle applies to a bundle basket, as a share of the list price (launch offer and bundle saving together). Paddle takes one discount per checkout. */
export const bundleChargePercent = 100 - ((100 - launchPercent) * (100 - bundlePercent)) / 100;

export type PackageSize = "starter" | "standard" | "library";
export type PackageTier = {
  size: PackageSize;
  name: string;
  /** Plain words for the topic range, e.g. "up to 5 topics". */
  range: string;
  minTopics: number;
  /** null = no upper limit. */
  maxTopics: number | null;
  /** List prices, as set in Paddle. Use tierCents() for what a student pays. */
  listCents: Record<Billing, number>;
};

/** One product per size. A ready-made package and a package a student builds are sold as the size that fits their topic count. */
export const packageTiers: readonly PackageTier[] = [
  { size: "starter", name: "Starter", range: "up to 5 topics", minTopics: 1, maxTopics: 5, listCents: { once: 1800, monthly: 400 } },
  { size: "standard", name: "Standard", range: "6 to 12 topics", minTopics: 6, maxTopics: 12, listCents: { once: 3000, monthly: 600 } },
  { size: "library", name: "Full subject library", range: "13 or more topics", minTopics: 13, maxTopics: null, listCents: { once: 4800, monthly: 800 } },
];

/** The size a package of this many topics is sold as, or null when it has no topics (or the count is not a whole number). */
export function packageTier(topicCount: number): PackageTier | null {
  if (!Number.isInteger(topicCount) || topicCount < 1) return null;
  return packageTiers.find((tier) => tier.maxTopics === null || topicCount <= tier.maxTopics) ?? null;
}

export const packageSize = (topicCount: number): PackageSize | null => packageTier(topicCount)?.size ?? null;

/** What a student pays for a package size, in cents. */
export const tierCents = (tier: PackageTier, billing: Billing, offer = true): number => launchCents(tier.listCents[billing], offer);

/** What a student pays, in cents, for a package with this many topics, or null for an empty package. */
export const packagePrice = (topicCount: number, billing: Billing, offer = true): number | null => { const tier = packageTier(topicCount); return tier ? tierCents(tier, billing, offer) : null; };

/** The regular (list) price in cents of a package with this many topics, or null for an empty package. */
export const packageListPrice = (topicCount: number, billing: Billing): number | null => packageTier(topicCount)?.listCents[billing] ?? null;

export type TierOutlook = {
  tier: PackageTier;
  /** The next size up, or null at the top. */
  next: PackageTier | null;
  /** How many more topics fit in this size before the price changes; null at the top size. */
  roomLeft: number | null;
  /** True when adding one more topic moves the package into the next size. */
  crossesOnNext: boolean;
  /** What that move adds to what the student pays, in cents; 0 when nothing would change. */
  stepCents: number;
};

/** Where a package of this many topics sits among the sizes, and what one more topic would do. Null for an empty package. */
export function tierOutlook(topicCount: number, billing: Billing, offer = true): TierOutlook | null {
  const tier = packageTier(topicCount);
  if (!tier) return null;
  const next = packageTiers[packageTiers.indexOf(tier) + 1] ?? null;
  const roomLeft = tier.maxTopics === null ? null : tier.maxTopics - topicCount;
  const crossesOnNext = next !== null && roomLeft === 0;
  return { tier, next, roomLeft, crossesOnNext, stepCents: crossesOnNext && next ? tierCents(next, billing, offer) - tierCents(tier, billing, offer) : 0 };
}

export type SubjectBasket = {
  /** Distinct subjects in the basket. */
  count: number;
  /** One pass at its list price, before any saving. */
  listUnitCents: number;
  /** All the passes at list price. */
  listSubtotalCents: number;
  /** What the launch offer takes off the whole basket. */
  launchSavingCents: number;
  /** One pass at the launch price, before the bundle saving. */
  unitCents: number;
  /** One pass after the bundle saving (equals unitCents when the bundle does not apply). */
  paidUnitCents: number;
  /** All the passes at the launch price. */
  subtotalCents: number;
  /** What the bundle saving takes off the launch prices; 0 when it does not apply. */
  discountCents: number;
  /** What the student pays. */
  totalCents: number;
  bundleApplied: boolean;
  /** Whole-number percentage taken off when the bundle applies, otherwise 0. */
  percentOff: number;
  /** How many more subjects would trigger the bundle (0 once it applies). */
  moreForBundle: number;
};

/**
 * The price of a set of subject passes at one billing choice: the launch offer, then the bundle saving when there are three or more distinct
 * subjects. The bundle saving is part of the launch offer, so once `offer` is false a basket pays the regular price for every pass.
 */
export function priceSubjectPasses(subjectIds: readonly string[], billing: Billing, offer = true): SubjectBasket {
  const count = new Set(subjectIds).size;
  const listUnitCents = subjectPassListCents[billing];
  const unitCents = launchCents(listUnitCents, offer);
  const bundleApplied = offer && count >= bundleMinSubjects;
  // The percentage is taken off each pass and rounded to whole cents, the way a percentage discount on each line behaves.
  const paidUnitCents = bundleApplied ? unitCents - Math.round((unitCents * bundlePercent) / 100) : unitCents;
  const subtotalCents = count * unitCents;
  const totalCents = count * paidUnitCents;
  return {
    count, listUnitCents, listSubtotalCents: count * listUnitCents, launchSavingCents: count * (listUnitCents - unitCents), unitCents, paidUnitCents, subtotalCents,
    discountCents: subtotalCents - totalCents,
    totalCents,
    bundleApplied,
    percentOff: bundleApplied ? bundlePercent : 0,
    moreForBundle: offer ? Math.max(0, bundleMinSubjects - count) : 0,
  };
}

/** "$24", "$2.80". Whole dollars drop the cents. */
export function formatPrice(cents: number): string {
  const rounded = Math.round(cents);
  const dollars = Math.floor(Math.abs(rounded) / 100), rest = Math.abs(rounded) % 100;
  return `${rounded < 0 ? "-" : ""}$${dollars}${rest ? `.${String(rest).padStart(2, "0")}` : ""}`;
}

export type BillingKind = "pass" | "package";
/** The names a billing choice goes by on the page. `per` follows the price: "$24 until my exam", "$4 a month". */
export const billingWords: Record<BillingKind, Record<Billing, { name: string; per: string; detail: string }>> = {
  pass: {
    once: { name: "Until my exam", per: "until my exam", detail: "One payment. Access ends after your exam session." },
    monthly: { name: "Monthly", per: "a month", detail: "Renews every month until you stop it." },
  },
  package: {
    once: { name: "6 months", per: "for 6 months", detail: "One payment for six months." },
    monthly: { name: "Monthly", per: "a month", detail: "Renews every month until you stop it." },
  },
};

/** What a checkout would be asked to buy, so the day billing opens the buy screen can hand its choice straight over. */
export type CheckoutOrder = {
  kind: "subjects";
  subjects: string[];
  billing: Billing;
  board: string;
  level: string;
  totalCents: number;
};

/** A saved buy choice. Kept in the browser only (lib/study/store.ts) and never sent anywhere. */
export type BuyChoice = { subjects: string[]; billing: Billing; savedAt?: string };

/** Reads a saved buy choice back safely: only subjects in `allowed`, a known billing choice, no repeats. Null when nothing usable is saved. */
export function cleanBuyChoice(raw: unknown, allowed: readonly string[]): BuyChoice | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  if (value.billing !== "once" && value.billing !== "monthly") return null;
  const subjects = Array.isArray(value.subjects) ? [...new Set(value.subjects.filter((id): id is string => typeof id === "string" && allowed.includes(id)))] : [];
  return { subjects, billing: value.billing, ...(typeof value.savedAt === "string" ? { savedAt: value.savedAt } : {}) };
}

export const sameChoice = (a: BuyChoice, b: BuyChoice) => a.billing === b.billing && a.subjects.length === b.subjects.length && a.subjects.every((id) => b.subjects.includes(id));
