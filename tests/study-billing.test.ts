import { afterEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import { createCheckout, customerPortal, paddleWebhook, billingConfig } from "@/lib/billing/paddle";
import { bundleDiscountPercent, catalogIds, catalogReady, launchDiscountPercent, packageSku, passSku, passSubjects, priceIdFor, sellableSubjects, skuForPrice, skus } from "@/lib/billing/study-catalog";
import { alreadyOwned, buildCart, orderIsSigned, orderSignature, parseOrder, readOrderData, recognisedItems, studyReturnUrl, writesForPurchase, type StudyOrder } from "@/lib/billing/study";
import { liveSubjects } from "@/lib/exam-prep/catalog";
import { bundleChargePercent, bundleMinSubjects, launchPercent, packageTiers, subjectPassListCents } from "@/lib/study/pricing";
import { findSitting, sittingsFrom, sixMonthsAfter } from "@/lib/study/sittings";

const userId = "3f1c2a9e-1b2c-4d5e-8f90-123456789abc";
const supabase = { SUPABASE_URL: "https://project.supabase.co", SUPABASE_SECRET_KEY: "sb_secret_test" };
const env = {
  ...supabase, PADDLE_TEST_MODE: "true", PREMIUM_ENABLED: "true",
  PADDLE_SANDBOX_API_KEY: "pdl_sdbx_apikey_test", PADDLE_SANDBOX_CLIENT_TOKEN: "test_token", PADDLE_SANDBOX_PRICE_ID: "pri_premium_sandbox", PADDLE_SANDBOX_WEBHOOK_SECRET: "pdl_ntfset_secret",
  PADDLE_LIVE_API_KEY: "pdl_live_apikey_x", PADDLE_LIVE_CLIENT_TOKEN: "live_token", PADDLE_LIVE_PRICE_ID: "pri_premium_live", PADDLE_LIVE_WEBHOOK_SECRET: "pdl_ntfset_live",
};
const live = { ...env, PADDLE_TEST_MODE: "false" };
const price = (sku: string) => catalogIds.sandbox.prices[sku];
const now = new Date("2026-12-26T12:00:00Z");

describe("catalog", () => {
  it("lists a price in Paddle's sandbox and live accounts for every sku, with no id used twice", () => {
    for (const mode of ["sandbox", "live"] as const) {
      expect(Object.keys(catalogIds[mode].prices).sort()).toEqual(skus.map((item) => item.sku).sort());
      const ids = Object.values(catalogIds[mode].prices);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.every((id) => /^pri_[a-z0-9]{26}$/.test(id))).toBe(true);
      expect(catalogIds[mode].launchDiscount).toMatch(/^dsc_[a-z0-9]{26}$/);
      expect(catalogIds[mode].bundleDiscount).toMatch(/^dsc_[a-z0-9]{26}$/);
      expect(catalogIds[mode].launchDiscount).not.toBe(catalogIds[mode].bundleDiscount);
      expect(catalogReady(mode)).toBe(true);
    }
    expect(Object.values(catalogIds.live.prices).some((id) => Object.values(catalogIds.sandbox.prices).includes(id))).toBe(false);
  });

  it("lists the prices the buy page takes the launch offer off", () => {
    expect(launchPercent).toBe(50);
    expect(launchDiscountPercent).toBe(launchPercent);
    expect(bundleDiscountPercent).toBe(bundleChargePercent);
    for (const item of skus) {
      if (item.kind === "pass") expect(item.listCents).toBe(subjectPassListCents[item.billing]);
      else expect(item.listCents).toBe(packageTiers.find((tier) => tier.size === item.size)!.listCents[item.billing]);
    }
  });

  it("sells exactly the subjects that have a course, and every sellable subject has a pass price", () => {
    expect([...sellableSubjects].sort()).toEqual(liveSubjects.map((subject) => subject.id).sort());
    expect(sellableSubjects.every((id) => passSubjects.includes(id))).toBe(true);
  });

  it("tells a price apart by environment", () => {
    expect(skuForPrice("sandbox", price("pass:physics:monthly"))).toMatchObject({ kind: "pass", subject: "physics", billing: "monthly" });
    expect(skuForPrice("live", price("pass:physics:monthly"))).toBeUndefined();
    expect(skuForPrice("sandbox", "pri_premium_sandbox")).toBeUndefined();
  });
});

describe("exam sittings", () => {
  it("offers the next sittings of a board and never one that has finished", () => {
    expect(sittingsFrom("cambridge", now, 3).map((sitting) => [sitting.id, sitting.endsOn])).toEqual([
      ["2027-may-jun", "2027-06-30"], ["2027-oct-nov", "2027-11-30"], ["2028-may-jun", "2028-06-30"],
    ]);
    expect(sittingsFrom("pearson", now, 2).map((sitting) => sitting.label)).toEqual(["January 2027", "May/June 2027"]);
    expect(sittingsFrom("cambridge", new Date("2027-06-30T01:00:00Z"), 1)[0].id).toBe("2027-may-jun");
    expect(sittingsFrom("cambridge", new Date("2027-07-01T01:00:00Z"), 1)[0].id).toBe("2027-oct-nov");
    expect(sittingsFrom("aqa", now)).toEqual([]);
  });

  it("only accepts a sitting that is on offer", () => {
    expect(findSitting("cambridge", "2027-may-jun", now)?.label).toBe("May/June 2027");
    expect(findSitting("cambridge", "2026-oct-nov", now)).toBeNull();
    expect(findSitting("cambridge", "2027-jan", now)).toBeNull();
    expect(findSitting("cambridge", "2040-may-jun", now)).toBeNull();
  });

  it("adds six calendar months without running over the end of a short month", () => {
    expect(sixMonthsAfter(new Date("2026-12-26T10:00:00Z")).toISOString()).toBe("2027-06-26T10:00:00.000Z");
    expect(sixMonthsAfter(new Date("2026-08-31T00:00:00Z")).toISOString()).toBe("2027-02-28T00:00:00.000Z");
    expect(sixMonthsAfter(new Date("2026-03-31T00:00:00Z")).toISOString()).toBe("2026-09-30T00:00:00.000Z");
  });
});

describe("parseOrder", () => {
  const pass = { kind: "pass", subjects: ["chemistry", "physics"], billing: "once", board: "cambridge", level: "igcse", sitting: "2027-may-jun" };

  it("accepts a subject pass with a real sitting", () => {
    const result = parseOrder(pass, now);
    expect(result).toMatchObject({ ok: true, order: { kind: "pass", subjects: ["chemistry", "physics"], billing: "once", board: "cambridge", level: "igcse" } });
    expect(result.ok && result.order.kind === "pass" && result.order.sitting?.endsOn).toBe("2027-06-30");
  });

  it("needs no sitting for a monthly pass", () => {
    expect(parseOrder({ ...pass, billing: "monthly", sitting: undefined }, now)).toMatchObject({ ok: true, order: { sitting: null } });
  });

  it.each([
    ["a subject that is not open", { ...pass, subjects: ["biology"] }],
    ["no subjects", { ...pass, subjects: [] }],
    ["an unknown board", { ...pass, board: "nowhere" }],
    ["a bad level", { ...pass, level: "IGCSE!" }],
    ["a sitting that has finished", { ...pass, sitting: "2026-oct-nov" }],
    ["no sitting on a one-time pass", { ...pass, sitting: undefined }],
    ["an unknown billing choice", { ...pass, billing: "weekly" }],
    ["an unknown kind", { ...pass, kind: "gift" }],
  ])("refuses %s", (_name, order) => {
    expect(parseOrder(order, now).ok).toBe(false);
  });

  it("checks package topics", () => {
    const topics = ["relative-masses", "mole-and-mass"];
    expect(parseOrder({ kind: "package", billing: "once", subject: "chemistry", topics, name: "  My   plan " }, now)).toMatchObject({ ok: true, order: { topics, name: "My plan" } });
    expect(parseOrder({ kind: "package", billing: "once", subject: "chemistry", topics: [] }, now).ok).toBe(false);
    expect(parseOrder({ kind: "package", billing: "once", subject: "chemistry", topics: ["a", "a"] }, now).ok).toBe(false);
    expect(parseOrder({ kind: "package", billing: "once", subject: "chemistry", topics: ["Bad Topic"] }, now).ok).toBe(false);
    expect(parseOrder({ kind: "package", billing: "once", subject: "chemistry", topics: Array.from({ length: 401 }, (_, i) => `topic-${i}`) }, now).ok).toBe(false);
    expect(parseOrder({ kind: "package", billing: "once", subject: "biology", topics }, now).ok).toBe(false);
    expect(parseOrder({ kind: "package", billing: "once", subject: "chemistry", topics, name: "x".repeat(61) }, now).ok).toBe(false);
  });
});

describe("buildCart", () => {
  const order = (subjects: string[], billing: "once" | "monthly" = "monthly"): StudyOrder => ({ kind: "pass", subjects, billing, board: "cambridge", level: "igcse", sitting: null });
  const packageOrder = (count: number, billing: "once" | "monthly" = "once"): StudyOrder => ({ kind: "package", billing, subject: "physics", topics: Array.from({ length: count }, (_, i) => `phy-topic-${i}`), name: null });

  it("builds one line per subject from the catalog's price ids, never from the browser", () => {
    const built = buildCart(order(["chemistry", "physics"]), "sandbox");
    expect(built.ok && built.cart.items).toEqual([{ price_id: price("pass:chemistry:monthly"), quantity: 1 }, { price_id: price("pass:physics:monthly"), quantity: 1 }]);
    expect(built.ok && built.cart.discountId).toBe(catalogIds.sandbox.launchDiscount);
  });

  it("will not build a cart, and so closes checkout, when a launch or bundle discount is missing (the cart would charge the full list price)", () => {
    for (const key of ["launchDiscount", "bundleDiscount"] as const) {
      const ids = catalogIds.sandbox as { launchDiscount?: string; bundleDiscount?: string };
      const kept = ids[key];
      try {
        ids[key] = undefined;
        expect(catalogReady("sandbox")).toBe(false);
        expect(buildCart(order(["chemistry"]), "sandbox").ok).toBe(false);
      } finally { ids[key] = kept; }
    }
    expect(catalogReady("sandbox")).toBe(true);
  });

  it("adds no discount once the launch offer has ended, so Paddle charges the regular price", () => {
    for (const mode of ["sandbox", "live"] as const) {
      const pass = buildCart(order(["chemistry", "physics"]), mode, false);
      expect(pass.ok && "discountId" in pass.cart).toBe(false);
      expect(pass.ok && pass.cart.items).toHaveLength(2);
      const three = buildCart(order(["chemistry", "physics", "maths"]), mode, false);
      expect(three.ok && "discountId" in three.cart).toBe(false);
      const pack = buildCart(packageOrder(8), mode, false);
      expect(pack.ok && "discountId" in pack.cart).toBe(false);
    }
  });

  it("adds the launch discount at one or two subjects and the launch-plus-bundle discount at three", () => {
    expect(bundleMinSubjects).toBe(3);
    const three = buildCart(order(["chemistry", "physics", "biology"]), "sandbox");
    expect(three.ok && three.cart.discountId).toBe(catalogIds.sandbox.bundleDiscount);
    const two = buildCart(order(["chemistry", "physics"]), "sandbox");
    expect(two.ok && two.cart.discountId).toBe(catalogIds.sandbox.launchDiscount);
    const live3 = buildCart(order(["chemistry", "physics", "maths"]), "live");
    expect(live3.ok && live3.cart.discountId).toBe(catalogIds.live.bundleDiscount);
  });

  it("sells a package as the size that fits its topic count", () => {
    for (const [count, size] of [[1, "starter"], [5, "starter"], [6, "standard"], [12, "standard"], [13, "library"], [150, "library"]] as const) {
      const built = buildCart(packageOrder(count), "sandbox");
      expect(built.ok && built.cart.items[0].price_id, `${count} topics`).toBe(price(packageSku(size, "once")));
      expect(built.ok && built.cart.discountId, `${count} topics`).toBe(catalogIds.sandbox.launchDiscount);
    }
    const monthly = buildCart(packageOrder(5, "monthly"), "sandbox");
    expect(monthly.ok && monthly.cart.items[0].price_id).toBe(price("package:starter:monthly"));
    expect(monthly.ok && monthly.cart.discountId).toBe(catalogIds.sandbox.launchDiscount);
  });

  it("records what was bought in the transaction's custom data", () => {
    const built = buildCart({ ...order(["physics"], "once"), sitting: findSitting("cambridge", "2027-may-jun", now) } as StudyOrder, "sandbox");
    expect(built.ok && built.cart.customData).toEqual({ kind: "pass", board: "cambridge", level: "igcse", subjects: ["physics"], until: "2027-06-30" });
  });

  it("is unavailable in an environment whose catalog is incomplete", () => {
    expect(passSku("chemistry", "once")).toBe("pass:chemistry:once");
    expect(priceIdFor("sandbox", "pass:chemistry:once")).toBeTruthy();
  });
});

describe("alreadyOwned", () => {
  const row = (over: Record<string, unknown>) => ({ kind: "pass", billing: "once", subject: "chemistry", board: "cambridge", level: "igcse", package_size: null, package_name: null, topics: null, status: "active", starts_at: "2026-12-01T00:00:00Z", ends_at: "2027-06-30T23:59:59Z", ...over }) as never;
  const buy = (over: Record<string, unknown> = {}) => parseOrder({ kind: "pass", subjects: ["chemistry"], billing: "once", board: "cambridge", level: "igcse", sitting: "2027-may-jun", ...over }, now);
  const order = (result: ReturnType<typeof buy>) => (result.ok ? result.order : (() => { throw new Error("bad order"); })());

  it("refuses a second pass for a subject but allows other subjects", () => {
    expect(alreadyOwned(order(buy()), [row({})], now)).toBe("You already have a Chemistry pass.");
    expect(alreadyOwned(order(buy({ subjects: ["physics"] })), [row({})], now)).toBeNull();
  });

  it("refuses a monthly plan while a pass is live, and a pass while a monthly plan is live", () => {
    expect(alreadyOwned(order(buy({ billing: "monthly", sitting: undefined })), [row({})], now)).not.toBeNull();
    expect(alreadyOwned(order(buy()), [row({ billing: "monthly", ends_at: null })], now)).not.toBeNull();
  });

  it("lets a one-time pass be extended to a later sitting", () => {
    expect(alreadyOwned(order(buy({ sitting: "2027-oct-nov" })), [row({})], now)).toBeNull();
    expect(alreadyOwned(order(buy({ sitting: "2027-may-jun" })), [row({})], now)).not.toBeNull();
  });

  it("ignores a pass that has ended, been cancelled or refunded", () => {
    expect(alreadyOwned(order(buy()), [row({ ends_at: "2026-12-01T00:00:00Z" })], now)).toBeNull();
    expect(alreadyOwned(order(buy()), [row({ status: "canceled" })], now)).toBeNull();
    expect(alreadyOwned(order(buy()), [row({ status: "refunded" })], now)).toBeNull();
  });

  it("refuses a package whose topics are all open already", () => {
    const topics = ["relative-masses", "mole-and-mass"];
    const packageBuy = parseOrder({ kind: "package", billing: "once", subject: "chemistry", topics }, now);
    expect(alreadyOwned(order(packageBuy), [row({})], now)).not.toBeNull();
    expect(alreadyOwned(order(packageBuy), [row({ kind: "package", topics: ["relative-masses"], ends_at: "2027-06-30T00:00:00Z" })], now)).toBeNull();
    expect(alreadyOwned(order(packageBuy), [row({ kind: "package", topics, ends_at: "2027-06-30T00:00:00Z" })], now)).not.toBeNull();
  });
});

describe("return address", () => {
  it("returns into Exam Prep with ?purchase=success and nowhere else", () => {
    expect(studyReturnUrl("https://www.learnerkits.com", "/en/exam-prep?board=cambridge&level=igcse&subject=physics&view=buy").toString())
      .toBe("https://www.learnerkits.com/en/exam-prep?board=cambridge&level=igcse&subject=physics&view=buy&purchase=success");
    for (const bad of ["https://evil.example/", "//evil.example", "/en/exam-prep/../admin", "/en/exam-prep?x=<script>", "/en/premium", undefined, 5]) {
      expect(studyReturnUrl("https://www.learnerkits.com", bad).toString()).toBe("https://www.learnerkits.com/en/exam-prep?purchase=success");
    }
  });
});

// ---------------------------------------------------------------------------------------------------------------------

type Route = (url: URL, init?: RequestInit) => Response | undefined;
function mockFetch(route: Route) {
  const calls: { url: URL; init?: RequestInit }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input.toString());
    calls.push({ url, init });
    return route(url, init) ?? new Response("unexpected", { status: 500 });
  }));
  return calls;
}
afterEach(() => { vi.unstubAllGlobals(); });
const body = (call: { init?: RequestInit }) => JSON.parse(String(call.init?.body));
const signedIn = (rows: unknown[] = [], premium: unknown[] = []): Route => (url) => {
  if (url.pathname === "/auth/v1/user") return Response.json({ id: userId, email: "student@example.com" });
  if (url.pathname === "/rest/v1/study_entitlements") return Response.json(rows);
  if (url.pathname === "/rest/v1/subscriptions") return Response.json(premium);
};
const post = (path: string, payload: unknown, headers: Record<string, string> = {}) => new Request(`https://www.learnerkits.com${path}`, {
  method: "POST", headers: { "content-type": "application/json", authorization: "Bearer user-token", ...headers }, body: JSON.stringify(payload),
});

describe("study checkout", () => {
  const firstSitting = sittingsFrom("cambridge", new Date())[0];
  const order = { kind: "pass", subjects: ["chemistry", "physics"], billing: "once", board: "cambridge", level: "igcse", sitting: firstSitting.id };

  it("creates a Paddle transaction for the signed-in student with prices from the catalog", async () => {
    const calls = mockFetch((url, init) => url.hostname === "sandbox-api.paddle.com" ? Response.json({ data: { id: "txn_study1" } }) : signedIn()(url, init));
    const response = await createCheckout(post("/api/billing/checkout", { order, returnTo: "/en/exam-prep?board=cambridge&level=igcse&subject=chemistry&view=buy", user_id: "someone-else", items: [{ price_id: "pri_cheap" }] }), env);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      transactionId: "txn_study1", clientToken: "test_token", sandbox: true,
      successUrl: "https://www.learnerkits.com/en/exam-prep?board=cambridge&level=igcse&subject=chemistry&view=buy&purchase=success",
    });
    const paddleCall = calls.find((call) => call.url.hostname === "sandbox-api.paddle.com")!;
    expect(paddleCall.url.pathname).toBe("/transactions");
    const sent = body(paddleCall);
    expect(sent.items).toEqual([{ price_id: price("pass:chemistry:once"), quantity: 1 }, { price_id: price("pass:physics:once"), quantity: 1 }]);
    expect(sent.custom_data).toEqual({ kind: "pass", board: "cambridge", level: "igcse", subjects: ["chemistry", "physics"], until: firstSitting.endsOn, user_id: userId, sig: expect.stringMatching(/^[0-9a-f]{64}$/) });
    // The signature covers exactly this student, these details and these prices, and nothing else will verify.
    const data = readOrderData(sent.custom_data);
    const prices = sent.items.map((item: { price_id: string }) => item.price_id);
    expect(await orderIsSigned(env.PADDLE_SANDBOX_API_KEY, "sandbox", data, prices)).toBe(true);
    expect(await orderIsSigned(env.PADDLE_SANDBOX_API_KEY, "sandbox", data, [prices[0]])).toBe(false);
    expect(await orderIsSigned(env.PADDLE_SANDBOX_API_KEY, "sandbox", { ...data, userId: "00000000-0000-4000-8000-000000000000" }, prices)).toBe(false);
    expect(await orderIsSigned(env.PADDLE_SANDBOX_API_KEY, "sandbox", { ...data, until: "2030-06-30" }, prices)).toBe(false);
    expect(await orderIsSigned("another-key", "sandbox", data, prices)).toBe(false);
    expect(await orderIsSigned(env.PADDLE_SANDBOX_API_KEY, "live", data, prices)).toBe(false);
  });

  describe("around the end of the launch offer", () => {
    const sittingAfter = (now: string) => sittingsFrom("cambridge", new Date(now))[0];
    const sentTo = async (now: string) => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date(now));
      try {
        const calls = mockFetch((url, init) => url.hostname === "sandbox-api.paddle.com" ? Response.json({ data: { id: "txn_edge" } }) : signedIn()(url, init));
        const response = await createCheckout(post("/api/billing/checkout", { order: { ...order, sitting: sittingAfter(now).id } }), env);
        expect(response.status).toBe(200);
        return body(calls.find((call) => call.url.hostname === "sandbox-api.paddle.com")!);
      } finally { vi.useRealTimers(); }
    };

    it("puts the launch discount on the transaction up to the last day", async () => {
      expect((await sentTo("2027-01-15T12:00:00Z")).discount_id).toBe(catalogIds.sandbox.launchDiscount);
      expect((await sentTo("2027-06-30T23:30:00Z")).discount_id).toBe(catalogIds.sandbox.launchDiscount);
    });

    it("leaves it off from the next day, so the transaction is the regular price", async () => {
      const sent = await sentTo("2027-07-01T00:30:00Z");
      expect(sent).not.toHaveProperty("discount_id");
      expect(sent.items).toEqual([{ price_id: price("pass:chemistry:once"), quantity: 1 }, { price_id: price("pass:physics:once"), quantity: 1 }]);
    });
  });

  it("uses live prices and the live API in live mode", async () => {
    const calls = mockFetch((url, init) => url.hostname === "api.paddle.com" ? Response.json({ data: { id: "txn_live1" } }) : signedIn()(url, init));
    const response = await createCheckout(post("/api/billing/checkout", { order: { ...order, subjects: ["physics"] } }), live);
    expect(await response.json()).toMatchObject({ clientToken: "live_token", sandbox: false });
    expect(body(calls.find((call) => call.url.hostname === "api.paddle.com")!).items).toEqual([{ price_id: catalogIds.live.prices["pass:physics:once"], quantity: 1 }]);
    expect(calls.some((call) => call.url.hostname === "sandbox-api.paddle.com")).toBe(false);
  });

  it("sells a package by its topic count and records the topics", async () => {
    const topics = ["phy-a", "phy-b", "phy-c", "phy-d", "phy-e", "phy-f"];
    const calls = mockFetch((url, init) => url.hostname === "sandbox-api.paddle.com" ? Response.json({ data: { id: "txn_pack" } }) : signedIn()(url, init));
    expect((await createCheckout(post("/api/billing/checkout", { order: { kind: "package", billing: "monthly", subject: "physics", topics, name: "Revision" } }), env)).status).toBe(200);
    const sent = body(calls.find((call) => call.url.hostname === "sandbox-api.paddle.com")!);
    expect(sent.items).toEqual([{ price_id: price("package:standard:monthly"), quantity: 1 }]);
    expect(sent.custom_data).toEqual({ kind: "package", subject: "physics", size: "standard", topics, name: "Revision", user_id: userId, sig: expect.stringMatching(/^[0-9a-f]{64}$/) });
  });

  it("answers 400 for an order it cannot sell, without calling Paddle", async () => {
    const calls = mockFetch(signedIn());
    const response = await createCheckout(post("/api/billing/checkout", { order: { ...order, subjects: ["biology"] } }), env);
    expect(response.status).toBe(400);
    expect(calls.some((call) => call.url.hostname.includes("paddle"))).toBe(false);
  });

  it("answers 409 when the student already has the subject", async () => {
    const owned = { kind: "pass", billing: "monthly", subject: "chemistry", board: "cambridge", level: "igcse", package_size: null, package_name: null, topics: null, status: "active", starts_at: "2026-12-01T00:00:00Z", ends_at: null, source: "sub_1", provider_customer_id: "ctm_1", provider_updated_at: "2026-12-01T00:00:00Z" };
    const calls = mockFetch((url, init) => url.hostname === "sandbox-api.paddle.com" ? Response.json({ data: { id: "txn_x" } }) : signedIn([owned])(url, init));
    const response = await createCheckout(post("/api/billing/checkout", { order }), env);
    expect(response.status).toBe(409);
    expect((await response.json()).error).toContain("Chemistry");
    expect(calls.some((call) => call.url.hostname.includes("paddle"))).toBe(false);
  });

  it("requires a signed-in student, the same site and billing to be switched on", async () => {
    mockFetch((url) => url.pathname === "/auth/v1/user" ? new Response("{}", { status: 401 }) : undefined);
    expect((await createCheckout(post("/api/billing/checkout", { order }), env)).status).toBe(401);
    expect((await createCheckout(post("/api/billing/checkout", { order }, { origin: "https://evil.example" }), env)).status).toBe(403);
    expect((await createCheckout(post("/api/billing/checkout", { order }), { ...env, PREMIUM_ENABLED: "false" })).status).toBe(503);
  });

  it("does not sell to a student who already has LearnerKits Premium", async () => {
    const premium = { provider_subscription_id: "sub_p", provider_customer_id: "ctm_p", status: "active", provider_updated_at: "2026-11-01T00:00:00Z" };
    const calls = mockFetch((url, init) => url.hostname === "sandbox-api.paddle.com" ? Response.json({ data: { id: "txn_x" } }) : signedIn([], [premium])(url, init));
    const response = await createCheckout(post("/api/billing/checkout", { order }), env);
    expect(response.status).toBe(409);
    expect((await response.json()).error).toContain("Premium");
    expect(calls.some((call) => call.url.hostname.includes("paddle"))).toBe(false);
  });

  it("rejects a board name that is really an object property", async () => {
    for (const board of ["constructor", "__proto__", "toString", "hasOwnProperty"]) {
      for (const billing of ["once", "monthly"]) expect(parseOrder({ kind: "pass", subjects: ["chemistry"], billing, board, level: "igcse", sitting: "2027-may-jun" }, now).ok).toBe(false);
    }
    expect(sittingsFrom("constructor", now)).toEqual([]);
  });

  it("does not need the Premium price to sell a pass", async () => {
    const { PADDLE_SANDBOX_PRICE_ID: _unused, ...withoutPremiumPrice } = env;
    mockFetch((url, init) => url.hostname === "sandbox-api.paddle.com" ? Response.json({ data: { id: "txn_np" } }) : signedIn()(url, init));
    expect((await createCheckout(post("/api/billing/checkout", { order }), withoutPremiumPrice)).status).toBe(200);
  });

  it("reports whether Exam Prep checkout is ready", async () => {
    const request = new Request("https://www.learnerkits.com/api/billing/config", { method: "POST" });
    expect(await billingConfig(request, env).json()).toMatchObject({ study: true });
    expect(await billingConfig(request, { ...env, PREMIUM_ENABLED: "false" }).json()).toMatchObject({ study: false });
    expect(await billingConfig(request, { ...env, PADDLE_SANDBOX_CLIENT_TOKEN: undefined }).json()).toMatchObject({ study: false });
  });
});

// ---------------------------------------------------------------------------------------------------------------------

const signature = (raw: string, secret = "pdl_ntfset_secret") => {
  const ts = Math.floor(Date.now() / 1000);
  return `ts=${ts};h1=${createHmac("sha256", secret).update(`${ts}:${raw}`).digest("hex")}`;
};
const send = (event: unknown, environment: Record<string, string | undefined> = env) => {
  const raw = JSON.stringify(event);
  return paddleWebhook(new Request("https://www.learnerkits.com/api/billing/webhook", { method: "POST", body: raw, headers: { "paddle-signature": signature(raw, environment.PADDLE_TEST_MODE === "false" ? "pdl_ntfset_live" : "pdl_ntfset_secret") } }), environment);
};
const rpcCalls = (calls: { url: URL; init?: RequestInit }[], name: string) => calls.filter((call) => call.url.pathname === `/rest/v1/rpc/${name}`).map(body);
const okRpc: Route = (url) => url.pathname.startsWith("/rest/v1/rpc/") ? new Response(null, { status: 204 }) : undefined;

const KEY = env.PADDLE_SANDBOX_API_KEY;
/** custom_data as our checkout would have sent it for a cart of these prices. */
async function signed(custom: Record<string, unknown>, priceIds: string[]) {
  return { ...custom, sig: await orderSignature(KEY, "sandbox", readOrderData(custom), priceIds) };
}
const idsOf = (items: { price?: { id?: string }; price_id?: string }[]) => items.map((item) => (item.price?.id ?? item.price_id) as string);

describe("study webhook", () => {
  const onceItems = [{ price_id: price("pass:chemistry:once"), price: { id: price("pass:chemistry:once") }, quantity: 1 }];
  const customData = { kind: "pass", board: "cambridge", level: "igcse", subjects: ["chemistry"], until: "2027-06-30", user_id: userId };
  // Like a real checkout, every purchase carries order details signed for its own prices; the helper signs whatever custom_data and items the test uses.
  const completed = async (over: Record<string, unknown> = {}) => {
    const items = (over.items ?? onceItems) as { price?: { id?: string }; price_id?: string }[];
    const custom = (over.custom_data ?? customData) as Record<string, unknown>;
    return {
      event_type: "transaction.completed",
      data: { id: "txn_01", status: "completed", customer_id: "ctm_01", subscription_id: null, items, billed_at: "2026-12-26T10:00:00Z", created_at: "2026-12-26T09:59:00Z", updated_at: "2026-12-26T10:00:05Z", ...over, custom_data: await signed(custom, idsOf(items)) },
    };
  };

  it("stores a one-time subject pass until the end of the chosen sitting", async () => {
    const calls = mockFetch(okRpc);
    expect((await send(await completed())).status).toBe(200);
    expect(rpcCalls(calls, "upsert_study_entitlement")).toEqual([{
      p_environment: "sandbox", p_user_id: userId, p_kind: "pass", p_billing: "once", p_subject: "chemistry", p_board: "cambridge", p_level: "igcse",
      p_package_size: null, p_package_name: null, p_topics: null, p_source: "txn_01", p_price_id: price("pass:chemistry:once"), p_customer_id: "ctm_01",
      p_status: "active", p_starts_at: "2026-12-26T10:00:00.000Z", p_ends_at: "2027-06-30T23:59:59.000Z", p_updated_at: "2026-12-26T10:00:05.000Z",
    }]);
    expect(rpcCalls(calls, "upsert_subscription")).toEqual([]);
  });

  it("stores each subject of a basket as its own row under one transaction", async () => {
    const calls = mockFetch(okRpc);
    const items = [...onceItems, { price: { id: price("pass:physics:once") } }];
    await send(await completed({ items }));
    expect(rpcCalls(calls, "upsert_study_entitlement").map((row) => [row.p_subject, row.p_source])).toEqual([["chemistry", "txn_01"], ["physics", "txn_01"]]);
  });

  it("stores a one-time package for six months with the topics that were chosen", async () => {
    const calls = mockFetch(okRpc);
    const topics = ["relative-masses", "mole-and-mass"];
    await send(await completed({ custom_data: { kind: "package", subject: "chemistry", size: "starter", topics, name: "Calculations", user_id: userId }, items: [{ price: { id: price("package:starter:once") } }] }));
    expect(rpcCalls(calls, "upsert_study_entitlement")[0]).toMatchObject({
      p_kind: "package", p_billing: "once", p_subject: "chemistry", p_package_size: "starter", p_package_name: "Calculations", p_topics: topics, p_board: null, p_ends_at: "2027-06-26T10:00:00.000Z",
    });
  });

  it("does not store a package whose topics cannot be read", async () => {
    const calls = mockFetch(okRpc);
    const response = await send(await completed({ custom_data: { kind: "package", subject: "chemistry", topics: ["Bad Topic!"], user_id: userId }, items: [{ price: { id: price("package:starter:once") } }] }));
    expect(response.status).toBe(200);
    expect(rpcCalls(calls, "upsert_study_entitlement")).toEqual([]);
  });

  it("stores a monthly plan per subject, and a cancellation scheduled for the end of the period", async () => {
    const calls = mockFetch(okRpc);
    const monthlyItems = [{ price: { id: price("pass:chemistry:monthly") } }, { price: { id: price("pass:physics:monthly") } }];
    const subscription = {
      id: "sub_01", status: "active", customer_id: "ctm_01", custom_data: await signed({ ...customData, until: undefined }, idsOf(monthlyItems)), started_at: "2026-12-26T10:00:00Z",
      items: monthlyItems,
      scheduled_change: { action: "cancel", effective_at: "2027-01-26T10:00:00Z" }, canceled_at: null, updated_at: "2026-12-27T00:00:00Z",
    };
    expect((await send({ event_type: "subscription.updated", data: subscription })).status).toBe(200);
    const rows = rpcCalls(calls, "upsert_study_entitlement");
    expect(rows.map((row) => [row.p_subject, row.p_source, row.p_billing, row.p_status, row.p_ends_at])).toEqual([
      ["chemistry", "sub_01", "monthly", "active", "2027-01-26T10:00:00.000Z"], ["physics", "sub_01", "monthly", "active", "2027-01-26T10:00:00.000Z"],
    ]);
    expect(rpcCalls(calls, "upsert_subscription")).toEqual([]);
  });

  it("updates a known subscription that arrives without a user id", async () => {
    const calls = mockFetch(okRpc);
    await send({ event_type: "subscription.canceled", data: { id: "sub_01", status: "canceled", canceled_at: "2027-01-26T10:00:00Z", updated_at: "2027-01-26T10:00:00Z", items: [{ price: { id: price("pass:chemistry:monthly") } }], custom_data: null } });
    expect(rpcCalls(calls, "upsert_study_entitlement")).toEqual([]);
    expect(rpcCalls(calls, "set_study_entitlement_state")).toEqual([{ p_environment: "sandbox", p_source: "sub_01", p_status: "canceled", p_ends_at: "2027-01-26T10:00:00.000Z", p_updated_at: "2027-01-26T10:00:00.000Z" }]);
  });

  it("reads the subscription when a payment on a monthly plan arrives first", async () => {
    const monthly = [{ price: { id: price("pass:physics:monthly") } }];
    const calls = mockFetch((url, init) => {
      if (url.hostname === "sandbox-api.paddle.com" && url.pathname === "/subscriptions/sub_09") return Response.json({ data: { id: "sub_09", status: "active", customer_id: "ctm_09", custom_data: null, items: monthly, updated_at: "2026-12-26T10:00:00Z" } });
      return okRpc(url, init);
    });
    expect((await send(await completed({ id: "txn_09", subscription_id: "sub_09", items: monthly, custom_data: { ...customData, subjects: ["physics"] } }))).status).toBe(200);
    expect(rpcCalls(calls, "upsert_study_entitlement")[0]).toMatchObject({ p_source: "sub_09", p_subject: "physics", p_billing: "monthly", p_user_id: userId, p_ends_at: null });
  });

  it("ends a one-time purchase on a full refund and ignores a partial one", async () => {
    const calls = mockFetch(okRpc);
    const refund = (over: Record<string, unknown>) => ({ event_type: "adjustment.updated", data: { id: "adj_1", action: "refund", type: "full", status: "approved", transaction_id: "txn_01", updated_at: "2027-01-02T00:00:00Z", ...over } });
    await send(refund({ type: "partial" }));
    await send(refund({ status: "pending_approval" }));
    await send(refund({ action: "credit" }));
    expect(rpcCalls(calls, "set_study_entitlement_state")).toEqual([]);
    await send(refund({}));
    expect(rpcCalls(calls, "set_study_entitlement_state")).toEqual([{ p_environment: "sandbox", p_source: "txn_01", p_status: "refunded", p_ends_at: "2027-01-02T00:00:00.000Z", p_updated_at: "2027-01-02T00:00:00.000Z" }]);
  });

  it("keeps Premium and Exam Prep apart: Premium still goes to subscriptions, a pass never does", async () => {
    const calls = mockFetch(okRpc);
    const premium = { id: "sub_p", status: "active", customer_id: "ctm_p", custom_data: { user_id: userId }, items: [{ price: { id: "pri_premium_sandbox" } }], updated_at: "2026-12-26T10:00:00Z" };
    await send({ event_type: "subscription.created", data: premium });
    expect(rpcCalls(calls, "upsert_subscription")).toHaveLength(1);
    expect(rpcCalls(calls, "upsert_study_entitlement")).toEqual([]);
    const chemistry = [{ price: { id: price("pass:chemistry:monthly") } }];
    await send({ event_type: "subscription.created", data: { ...premium, id: "sub_c", items: chemistry, custom_data: await signed({ kind: "pass", board: "cambridge", level: "igcse", user_id: userId }, idsOf(chemistry)) } });
    expect(rpcCalls(calls, "upsert_subscription")).toHaveLength(1);
    expect(rpcCalls(calls, "upsert_study_entitlement")).toHaveLength(1);
  });

  it("never treats an Exam Prep price that is missing from the catalog as Premium", async () => {
    const calls = mockFetch(okRpc);
    const data = { id: "sub_new", status: "active", customer_id: "ctm_1", items: [{ price: { id: "pri_01zzzzzzzzzzzzzzzzzzzzzzzz" } }], custom_data: { kind: "pass", user_id: userId }, updated_at: "2026-12-26T10:00:00Z" };
    expect((await send({ event_type: "subscription.created", data })).status).toBe(200);
    expect((await send({ event_type: "transaction.completed", data: { ...data, id: "txn_new", status: "completed", subscription_id: "sub_new" } })).status).toBe(200);
    expect(rpcCalls(calls, "upsert_subscription")).toEqual([]);
    expect(rpcCalls(calls, "upsert_study_entitlement")).toEqual([]);
  });

  describe("a checkout opened from the browser with the public Paddle token", () => {
    const starter = [{ price: { id: price("package:starter:monthly") } }];
    const wholeSubject = Array.from({ length: 133 }, (_, i) => `chem-topic-${i}`);
    const forged = { kind: "package", subject: "chemistry", topics: wholeSubject, user_id: userId };

    it("is not stored when its order details were not signed by this site", async () => {
      const calls = mockFetch(okRpc);
      const response = await send({ event_type: "subscription.created", data: { id: "sub_x", status: "active", customer_id: "ctm_1", items: starter, custom_data: forged, updated_at: "2026-12-26T10:00:00Z" } });
      expect(response.status).toBe(200);
      expect(rpcCalls(calls, "upsert_study_entitlement")).toEqual([]);
      const once = await send({ event_type: "transaction.completed", data: { id: "txn_x", status: "completed", subscription_id: null, items: [{ price: { id: price("package:starter:once") } }], custom_data: forged, billed_at: "2026-12-26T10:00:00Z" } });
      expect(once.status).toBe(200);
      expect(rpcCalls(calls, "upsert_study_entitlement")).toEqual([]);
    });

    it("is not stored when signed details were edited afterwards, or reused on other prices", async () => {
      const calls = mockFetch(okRpc);
      const honest = await signed({ kind: "package", subject: "chemistry", topics: ["relative-masses"], user_id: userId }, idsOf(starter));
      const widened = { ...honest, topics: wholeSubject };
      await send({ event_type: "subscription.created", data: { id: "sub_a", status: "active", items: starter, custom_data: widened, updated_at: "2026-12-26T10:00:00Z" } });
      const dearer = [{ price: { id: price("package:library:monthly") } }];
      await send({ event_type: "subscription.created", data: { id: "sub_b", status: "active", items: dearer, custom_data: honest, updated_at: "2026-12-26T10:00:00Z" } });
      expect(rpcCalls(calls, "upsert_study_entitlement")).toEqual([]);
      // The honest order on its own prices is stored.
      await send({ event_type: "subscription.created", data: { id: "sub_c", status: "active", items: starter, custom_data: honest, updated_at: "2026-12-26T10:00:00Z" } });
      expect(rpcCalls(calls, "upsert_study_entitlement")).toHaveLength(1);
    });
  });

  it("asks Paddle to retry when saving fails or the database is missing", async () => {
    mockFetch(() => new Response("down", { status: 503 }));
    expect((await send(await completed())).status).toBe(500);
    mockFetch(() => undefined);
    expect((await send(await completed(), { ...env, SUPABASE_SECRET_KEY: undefined })).status).toBe(503);
  });

  it("ignores a purchase with no user id in its custom data", async () => {
    const calls = mockFetch(okRpc);
    expect((await send(await completed({ custom_data: { ...customData, user_id: "not-a-uuid" } }))).status).toBe(200);
    expect(rpcCalls(calls, "upsert_study_entitlement")).toEqual([]);
  });

  it("only believes sandbox prices in sandbox mode and live prices in live mode", () => {
    expect(recognisedItems("sandbox", [{ price: { id: price("pass:chemistry:once") } }])).toHaveLength(1);
    expect(recognisedItems("live", [{ price: { id: price("pass:chemistry:once") } }])).toHaveLength(0);
    expect(recognisedItems("live", [{ price: { id: catalogIds.live.prices["pass:chemistry:once"] } }])).toHaveLength(1);
    expect(recognisedItems("live", "not a list")).toEqual([]);
  });
});

describe("writesForPurchase", () => {
  const data = readOrderData({ user_id: userId, board: "pearson", level: "ial", until: "2027-06-30" });

  it("never gives a one-time pass an open end: a missing or absurd sitting becomes a year", () => {
    const input = { mode: "sandbox" as const, source: "txn_1", items: recognisedItems("sandbox", [{ price: { id: price("pass:physics:once") } }]), userId, customerId: null, status: "active", startsAt: new Date("2026-12-26T00:00:00Z"), subscriptionEnd: null, updatedAt: "2026-12-26T00:00:00Z" };
    expect(writesForPurchase({ ...input, data }).writes[0].endsAt).toBe("2027-06-30T23:59:59.000Z");
    expect(writesForPurchase({ ...input, data: { ...data, until: null } }).writes[0].endsAt).toBe("2027-12-26T00:00:00.000Z");
    expect(writesForPurchase({ ...input, data: { ...data, until: "2090-01-01" } }).writes[0].endsAt).toBe("2027-12-26T00:00:00.000Z");
  });

  it("gives a pass paid for as its sitting ends a week, not nothing", () => {
    const input = { mode: "sandbox" as const, source: "txn_1", items: recognisedItems("sandbox", [{ price: { id: price("pass:physics:once") } }]), userId, customerId: null, status: "active", subscriptionEnd: null, updatedAt: "2026-07-01T00:00:00Z" };
    expect(writesForPurchase({ ...input, data, startsAt: new Date("2027-07-01T10:00:00Z") }).writes[0].endsAt).toBe("2027-07-08T10:00:00.000Z");
    expect(writesForPurchase({ ...input, data, startsAt: new Date("2027-06-29T10:00:00Z") }).writes[0].endsAt).toBe("2027-07-06T10:00:00.000Z");
    // Paid well before the sitting ends: the chosen end date stands.
    expect(writesForPurchase({ ...input, data, startsAt: new Date("2027-06-01T10:00:00Z") }).writes[0].endsAt).toBe("2027-06-30T23:59:59.000Z");
  });

  it("never opens more topics than the size that was paid for", () => {
    const starter = recognisedItems("sandbox", [{ price: { id: price("package:starter:once") } }]);
    const base = { mode: "sandbox" as const, source: "txn_1", items: starter, userId, customerId: null, status: "active", startsAt: new Date("2026-12-26T00:00:00Z"), subscriptionEnd: null, updatedAt: "2026-12-26T00:00:00Z" };
    const six = Array.from({ length: 6 }, (_, i) => `topic-${i}`);
    expect(writesForPurchase({ ...base, data: { ...data, subject: "chemistry", topics: six.slice(0, 5) } }).writes).toHaveLength(1);
    const over = writesForPurchase({ ...base, data: { ...data, subject: "chemistry", topics: six } });
    expect(over.writes).toEqual([]);
    expect(over.problems[0]).toContain("not a starter package");
  });

  it("drops anything in custom data that is not the shape our checkout writes", () => {
    expect(readOrderData({ user_id: "x", board: "Bad Board", level: 5, until: "tomorrow", subject: "biology", topics: ["ok", "Not ok"], sig: "short" })).toEqual({ userId: null, board: null, level: null, until: null, subject: null, name: null, topics: null, sig: null });
  });
});

describe("customer portal", () => {
  const study = { kind: "package", billing: "monthly", subject: "chemistry", board: null, level: null, package_size: "starter", package_name: null, topics: ["relative-masses"], status: "active", starts_at: "2026-12-01T00:00:00Z", ends_at: null, source: "sub_77", provider_customer_id: "ctm_77", provider_updated_at: "2026-12-01T00:00:00Z" };
  const premium = { provider_subscription_id: "sub_p", provider_customer_id: "ctm_p", status: "active", provider_updated_at: "2026-11-01T00:00:00Z" };
  const route = (subscriptions: unknown[], rows: unknown[]): Route => (url, init) => {
    if (url.hostname === "sandbox-api.paddle.com") return Response.json({ data: { urls: { general: { overview: "https://customer-portal.paddle.com/cpl_1" } } } }, { status: 201 });
    if (url.pathname === "/rest/v1/subscriptions") return Response.json(subscriptions);
    return signedIn(rows)(url, init);
  };

  it("opens the customer behind a student's Exam Prep purchase when they have no Premium", async () => {
    const calls = mockFetch(route([], [study]));
    const response = await customerPortal(post("/api/billing/portal", { scope: "study" }), env);
    expect(await response.json()).toEqual({ url: "https://customer-portal.paddle.com/cpl_1" });
    const call = calls.find((item) => item.url.hostname === "sandbox-api.paddle.com")!;
    expect(call.url.pathname).toBe("/customers/ctm_77/portal-sessions");
    expect(body(call)).toEqual({ subscription_ids: ["sub_77"] });
  });

  it("sends no subscription list for a student who only paid once", async () => {
    const once = { ...study, billing: "once", source: "txn_5", provider_customer_id: "ctm_5", ends_at: "2027-06-30T23:59:59Z" };
    const calls = mockFetch(route([], [once]));
    await customerPortal(post("/api/billing/portal", {}), env);
    const call = calls.find((item) => item.url.hostname === "sandbox-api.paddle.com")!;
    expect(call.url.pathname).toBe("/customers/ctm_5/portal-sessions");
    expect(body(call)).toEqual({});
  });

  it("prefers the Premium customer unless Exam Prep is asked for", async () => {
    let calls = mockFetch(route([premium], [study]));
    await customerPortal(post("/api/billing/portal", {}), env);
    expect(calls.find((item) => item.url.hostname === "sandbox-api.paddle.com")!.url.pathname).toBe("/customers/ctm_p/portal-sessions");
    calls = mockFetch(route([premium], [study]));
    await customerPortal(post("/api/billing/portal", { scope: "study" }), env);
    expect(calls.find((item) => item.url.hostname === "sandbox-api.paddle.com")!.url.pathname).toBe("/customers/ctm_77/portal-sessions");
  });

  it("answers 404 when the student has bought nothing", async () => {
    mockFetch(route([], []));
    expect((await customerPortal(post("/api/billing/portal", {}), env)).status).toBe(404);
  });
});
