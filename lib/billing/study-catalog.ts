// What LearnerKits Exam Prep sells in Paddle: the price ids of the subject passes and packages, per Paddle environment.
// The live ids are the ones in docs/paddle-catalog.md. Sandbox has its own copy of the same catalog (created by
// `npm run paddle:catalog`), because Paddle ids are never shared between its sandbox and live accounts.
// Dependency-free and erasable TypeScript only: the Worker, the browser and scripts/*.mjs all import it.

export type CatalogMode = "sandbox" | "live";
export type StudyBilling = "once" | "monthly";
export type PackageSize = "starter" | "standard" | "library";

/** Subjects a pass can be bought for today. Biology and Mathematics have Paddle prices but no course, so they are not sellable. */
export const sellableSubjects: readonly string[] = ["chemistry", "physics"];
/** Every subject that has a pass price in Paddle, sellable or not. */
export const passSubjects: readonly string[] = ["chemistry", "physics", "biology", "maths"];
export const packageSizes: readonly PackageSize[] = ["starter", "standard", "library"];

export type Sku =
  | { sku: string; kind: "pass"; subject: string; billing: StudyBilling; listCents: number }
  | { sku: string; kind: "package"; size: PackageSize; billing: StudyBilling; listCents: number };

// LIST prices, the amounts set in Paddle. The server adds the launch discount (50 %) to every cart, so a student pays half of these.
const passCents: Record<StudyBilling, number> = { once: 4800, monthly: 800 };
const packageCents: Record<PackageSize, Record<StudyBilling, number>> = {
  starter: { once: 1800, monthly: 400 },
  standard: { once: 3000, monthly: 600 },
  library: { once: 4800, monthly: 800 },
};
/** The launch offer and the bundle saving as Paddle discounts, in percent of the list price. The bundle one is the two together (50 % then 30 % of the rest = 65 %), because Paddle takes one discount per checkout. */
export const launchDiscountPercent = 50;
export const bundleDiscountPercent = 65;
const billingList: readonly StudyBilling[] = ["once", "monthly"];

export const passSku = (subject: string, billing: StudyBilling) => `pass:${subject}:${billing}`;
export const packageSku = (size: PackageSize, billing: StudyBilling) => `package:${size}:${billing}`;

/** Every price the catalog has, with its LIST amount in US cents. tests/study-billing.test.ts keeps the amounts equal to lib/study/pricing.ts. */
export const skus: readonly Sku[] = [
  ...passSubjects.flatMap((subject) => billingList.map((billing): Sku => ({ sku: passSku(subject, billing), kind: "pass", subject, billing, listCents: passCents[billing] }))),
  ...packageSizes.flatMap((size) => billingList.map((billing): Sku => ({ sku: packageSku(size, billing), kind: "package", size, billing, listCents: packageCents[size][billing] }))),
];

type Ids = {
  prices: Readonly<Record<string, string>>;
  /** 50 % off every price below: the launch offer. The server adds it to every Exam Prep cart. */
  launchDiscount?: string;
  /** 65 % off the subject-pass prices: the launch offer and the 30 % bundle saving together; the server adds it instead of the one above for 3 or more subjects. */
  bundleDiscount?: string;
};

export const catalogIds: Readonly<Record<CatalogMode, Ids>> = {
  live: {
    prices: {
      "pass:chemistry:once": "pri_01mapxqsq8e8prk2vz18skw083", "pass:chemistry:monthly": "pri_01mapxqt0qfvpjhfp4wh3zhcwb",
      "pass:physics:once": "pri_01mapxqtr6nxdqqjpdnbxw6rj7", "pass:physics:monthly": "pri_01mapxqv2zpkb68q8q6x94barh",
      "pass:biology:once": "pri_01mapxqvw1nbqegz4h7pyvav0w", "pass:biology:monthly": "pri_01mapxqw6zqymt6vc9d17zr9ws",
      "pass:maths:once": "pri_01mapxqx49zxrf2npw34ymg77v", "pass:maths:monthly": "pri_01mapxqxfp91h0e3nsy9jkmwdx",
      "package:starter:once": "pri_01mapxqya1ndmhhb3d0bbty1fm", "package:starter:monthly": "pri_01mapxqym38gj79qw2zwwy3m2a",
      "package:standard:once": "pri_01mapxqzeet18rrb12btshw1ax", "package:standard:monthly": "pri_01mapxqzv00zewvjn6qh44qyzf",
      "package:library:once": "pri_01mapxr1avb3a1brytghq8y936", "package:library:monthly": "pri_01mapxr1rx6ypb1sqw0kxr5538",
    },
    launchDiscount: "dsc_01mat03s8d9mrd0kpv4er9tv02",
    bundleDiscount: "dsc_01mapxr275vy87nwpakzvwej42",
  },
  // Created by `npm run paddle:catalog` (sandbox only) on 2026-12-26; same names and amounts as the live catalog (`npm run paddle:offer` keeps them level).
  sandbox: {
    prices: {
      "pass:chemistry:once": "pri_01masrc42yc2e7cse6sf66er0w", "pass:chemistry:monthly": "pri_01masrc4dhxbsjzt5qh1cn9jdz",
      "pass:physics:once": "pri_01masrc4rdq9j04vp9k540mhce", "pass:physics:monthly": "pri_01masrc549xt2r2jey9k80786d",
      "pass:biology:once": "pri_01masrc5g5qan26sfw542vkpkc", "pass:biology:monthly": "pri_01masrc5v9jtwk8bg3qj4g504r",
      "pass:maths:once": "pri_01masrc66b2m3mhpbgq498dk3m", "pass:maths:monthly": "pri_01masrc6gz11evftevyx1vwt3w",
      "package:starter:once": "pri_01masrc6vqr4qbfgv2z7pgt451", "package:starter:monthly": "pri_01masrc76mq8cyb7808s05xg4z",
      "package:standard:once": "pri_01masrc8cc9rfzat4wref6s1sx", "package:standard:monthly": "pri_01masrc8phjm4jdwwpvs3cvdj9",
      "package:library:once": "pri_01masrc92t5hsh7d7vtasmbwmw", "package:library:monthly": "pri_01masrc9d9z88pvjt5wzkpqevt",
    },
    launchDiscount: "dsc_01maszzzdefw07aq90cbkhj9xb",
    bundleDiscount: "dsc_01masrc9we2dr4pk0rshmkcwf0",
  },
};

export const skuFor = (sku: string): Sku | undefined => skus.find((item) => item.sku === sku);

/** The Paddle price id for a sku in this environment, or undefined when that environment has no such price. */
export const priceIdFor = (mode: CatalogMode, sku: string): string | undefined => catalogIds[mode].prices[sku];

/** What a Paddle price id means in this environment (a webhook item), or undefined for a price that is not part of Exam Prep. */
export function skuForPrice(mode: CatalogMode, priceId: string): Sku | undefined {
  const sku = Object.keys(catalogIds[mode].prices).find((key) => catalogIds[mode].prices[key] === priceId);
  return sku ? skuFor(sku) : undefined;
}

/**
 * True when everything the site can sell exists in this environment: the sellable subjects' passes, all packages, and both discounts. Without the
 * launch discount a cart would charge the full list price, double what the buy page shows, so a missing discount closes checkout.
 */
export function catalogReady(mode: CatalogMode): boolean {
  const ids = catalogIds[mode];
  return Boolean(ids.launchDiscount && ids.bundleDiscount)
    && skus.every((item) => (item.kind === "pass" && !sellableSubjects.includes(item.subject)) || Boolean(priceIdFor(mode, item.sku)));
}
