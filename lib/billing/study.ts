// Exam Prep purchases on the server: validating an order, building the Paddle cart, refusing a double purchase, and turning
// Paddle's webhook events into rows in public.study_entitlements. LearnerKits Premium stays in lib/billing/paddle.ts; the webhook
// sends each Paddle price to the right place, so a Chemistry pass can never switch on Premium.
import type { PaddleSettings } from "./paddle-config";
import { catalogIds, catalogReady, packageSku, passSku, priceIdFor, sellableSubjects, skuFor, skuForPrice, type CatalogMode, type Sku, type StudyBilling } from "./study-catalog";
import { activeRows, isStudyActive, packageCoverage, studyEntitlementColumns, type StudyEntitlementRow } from "./study-entitlement";
import { bundleMinSubjects, launchActive, packageTier } from "../study/pricing";
import { findSitting, hasSeries, sittingEnd, sixMonthsAfter, type Sitting } from "../study/sittings";
import { isEntitled } from "./entitlement";
import { json, readSubscriptions, rpc, type Admin } from "../server/supabase";

type Loose = Record<string, unknown>;
const obj = (value: unknown): Loose => (value && typeof value === "object" && !Array.isArray(value) ? value as Loose : {});
const str = (value: unknown): string | null => (typeof value === "string" ? value : null);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const slug = /^[a-z0-9-]{1,80}$/;
const levelPattern = /^[a-z0-9-]{1,40}$/;
const day = /^\d{4}-\d{2}-\d{2}$/;
export const maxPackageTopics = 400;
const subjectName = (subject: string) => `${subject[0].toUpperCase()}${subject.slice(1)}`;

// ---------------------------------------------------------------------------------------------------------------------
// The order the browser sends, and the cart we build from it
// ---------------------------------------------------------------------------------------------------------------------

export type StudyOrder =
  | { kind: "pass"; subjects: string[]; billing: StudyBilling; board: string; level: string; sitting: Sitting | null }
  | { kind: "package"; billing: StudyBilling; subject: string; topics: string[]; name: string | null };

export type OrderResult = { ok: true; order: StudyOrder } | { ok: false; error: string };

/**
 * Checks what the browser asked to buy. Nothing here is trusted: the subjects must be sellable, the board known, the sitting one a
 * student could still choose today, and the topics well-formed. Prices never come from the browser; they come from the catalog.
 */
export function parseOrder(raw: unknown, now: Date = new Date()): OrderResult {
  const order = obj(raw);
  const billing = order.billing;
  if (billing !== "once" && billing !== "monthly") return { ok: false, error: "Choose how you would like to pay." };

  if (order.kind === "pass") {
    const subjects = Array.isArray(order.subjects) ? [...new Set(order.subjects.filter((id): id is string => typeof id === "string"))] : [];
    if (!subjects.length || subjects.length > sellableSubjects.length) return { ok: false, error: "Choose at least one subject." };
    if (subjects.some((id) => !sellableSubjects.includes(id))) return { ok: false, error: "One of those subjects is not open yet." };
    const board = str(order.board) ?? "";
    if (!hasSeries(board)) return { ok: false, error: "Choose your exam board first." };
    const level = str(order.level) ?? "";
    if (!levelPattern.test(level)) return { ok: false, error: "Choose your level first." };
    let sitting: Sitting | null = null;
    if (billing === "once") {
      sitting = findSitting(board, str(order.sitting) ?? "", now);
      if (!sitting) return { ok: false, error: "Choose the exam sitting your pass should run to." };
    }
    return { ok: true, order: { kind: "pass", subjects, billing, board, level, sitting } };
  }

  if (order.kind === "package") {
    const subject = str(order.subject) ?? "";
    if (!sellableSubjects.includes(subject)) return { ok: false, error: "Choose Chemistry or Physics for your package." };
    const topics = Array.isArray(order.topics) ? order.topics : [];
    if (!topics.length) return { ok: false, error: "Pick at least one topic." };
    if (topics.length > maxPackageTopics || !topics.every((id) => typeof id === "string" && slug.test(id)) || new Set(topics).size !== topics.length) return { ok: false, error: "Those topics could not be read. Please rebuild the package." };
    const name = str(order.name)?.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim() ?? "";
    if (name.length > 60) return { ok: false, error: "Keep the package name to 60 characters or fewer." };
    return { ok: true, order: { kind: "package", billing, subject, topics: topics as string[], name: name || null } };
  }
  return { ok: false, error: "Choose a subject pass or a package." };
}

export type Cart = {
  items: { price_id: string; quantity: 1 }[];
  /** Goes on the Paddle transaction (and from there to its subscription). The caller adds user_id from the verified session. */
  customData: Loose;
  /** The launch offer, or the launch offer plus the bundle saving. Every cart carries one while the offer runs, because Paddle's prices are the regular (list) prices; none after it ends. */
  discountId?: string;
  lines: Sku[];
};

/** The Paddle cart for an order: one price per subject, or the package size that fits the topic count; the launch discount on every cart while the offer runs, and the bundle one (launch offer and bundle saving together) at 3 or more subjects; once the offer has ended the cart has no discount and Paddle charges the regular price. */
export function buildCart(order: StudyOrder, mode: CatalogMode, offer = true): { ok: true; cart: Cart } | { ok: false; error: string } {
  const unavailable = { ok: false as const, error: "Purchases are not available yet. Please try again later." };
  if (!catalogReady(mode)) return unavailable;
  if (order.kind === "pass") {
    const skus = order.subjects.map((subject) => passSku(subject, order.billing));
    const ids = skus.map((sku) => priceIdFor(mode, sku));
    if (ids.some((id) => !id)) return unavailable;
    const discountId = offer ? order.subjects.length >= bundleMinSubjects ? catalogIds[mode].bundleDiscount : catalogIds[mode].launchDiscount : undefined;
    return {
      ok: true,
      cart: {
        items: ids.map((id) => ({ price_id: id as string, quantity: 1 })),
        customData: { kind: "pass", board: order.board, level: order.level, subjects: order.subjects, ...(order.sitting ? { until: order.sitting.endsOn } : {}) },
        ...(discountId ? { discountId } : {}),
        lines: skus.map((sku) => skuFor(sku) as Sku),
      },
    };
  }
  const tier = packageTier(order.topics.length);
  if (!tier) return unavailable;
  const sku = packageSku(tier.size, order.billing);
  const id = priceIdFor(mode, sku);
  if (!id) return unavailable;
  return {
    ok: true,
    cart: {
      items: [{ price_id: id, quantity: 1 }],
      customData: { kind: "package", subject: order.subject, size: tier.size, topics: order.topics, ...(order.name ? { name: order.name } : {}) },
      ...(offer ? { discountId: catalogIds[mode].launchDiscount } : {}),
      lines: [skuFor(sku) as Sku],
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Reading what a student already has
// ---------------------------------------------------------------------------------------------------------------------

export type StudyRow = StudyEntitlementRow & { source: string; provider_customer_id: string | null; provider_updated_at: string };

export async function readStudyRows(admin: Admin, userId: string, environment: CatalogMode): Promise<StudyRow[]> {
  const url = new URL("/rest/v1/study_entitlements", admin.base);
  url.searchParams.set("user_id", `eq.${userId}`);
  url.searchParams.set("environment", `eq.${environment}`);
  url.searchParams.set("select", `${studyEntitlementColumns},source,provider_customer_id,provider_updated_at`);
  url.searchParams.set("order", "provider_updated_at.desc");
  const response = await fetch(url, { headers: admin.headers, signal: AbortSignal.timeout(8_000) });
  if (!response.ok) throw new Error(`Supabase study_entitlements read failed: ${response.status}`);
  return await response.json() as StudyRow[];
}

/**
 * Why this order would only buy something the student already has, or null when it is fine to sell. A pass for a subject is refused
 * while they hold one, except a one-time pass that runs to a later exam sitting (an extension). A package is refused when every topic
 * in it is already open to them.
 */
export function alreadyOwned(order: StudyOrder, rows: readonly StudyEntitlementRow[], now: Date = new Date()): string | null {
  const live = activeRows(rows, now);
  if (order.kind === "package") {
    return packageCoverage(live, order.subject, order.topics, now).complete ? "You already have every one of these topics." : null;
  }
  for (const subject of order.subjects) {
    const held = live.filter((row) => row.kind === "pass" && row.subject === subject);
    const blocked = held.some((row) => {
      if (row.billing === "monthly" || order.billing === "monthly") return true;
      return !order.sitting || !row.ends_at || Date.parse(row.ends_at) >= sittingEnd(order.sitting).getTime();
    });
    if (blocked) return `You already have a ${subjectName(subject)} pass.`;
  }
  return null;
}

// ---------------------------------------------------------------------------------------------------------------------
// Checkout
// ---------------------------------------------------------------------------------------------------------------------

/** Where Paddle sends the student after paying: back into Exam Prep, with ?purchase=success so the page can wait for the webhook. */
export function studyReturnUrl(origin: string, requested: unknown): URL {
  const target = typeof requested === "string" && /^\/en\/exam-prep(\?[a-z0-9=&-]{0,300})?$/.test(requested) ? requested : "/en/exam-prep";
  const url = new URL(target, origin);
  url.searchParams.set("purchase", "success");
  return url;
}

export type CheckoutDeps = {
  body: Loose;
  user: { id: string };
  admin: Admin;
  settings: PaddleSettings & { apiKey: string; clientToken: string };
  origin: string;
  paddle: (path: string, init: RequestInit) => Promise<Response>;
  now?: Date;
};

/** POST /api/billing/checkout with an `order`: creates the Paddle transaction the browser then opens. */
export async function studyCheckout({ body, user, admin, settings, origin, paddle, now = new Date() }: CheckoutDeps): Promise<Response> {
  const parsed = parseOrder(body.order, now);
  if (!parsed.ok) return json(400, { error: parsed.error });
  const built = buildCart(parsed.order, settings.mode, launchActive(now));
  if (!built.ok) return json(503, { error: built.error });
  try {
    // LearnerKits Premium already includes every subject and package, so there is nothing to sell to a subscriber.
    if ((await readSubscriptions(admin, user.id, settings.mode)).some((row) => isEntitled(row))) return json(409, { error: "Your LearnerKits Premium plan already includes everything a subject pass or package does." });
    const owned = alreadyOwned(parsed.order, await readStudyRows(admin, user.id, settings.mode), now);
    if (owned) return json(409, { error: owned });
  } catch { return json(503, { error: "Purchases are not available yet. Please try again later." }); }

  const { cart } = built;
  // Paddle.js runs in the browser with a public token, so a student could open a checkout of their own with any custom_data. The details that
  // decide what an entitlement contains are therefore signed here, and the webhook ignores a purchase whose signature does not match.
  const signed = { ...cart.customData, user_id: user.id };
  const signature = await orderSignature(settings.apiKey, settings.mode, readOrderData(signed), cart.items.map((item) => item.price_id));
  try {
    const response = await paddle("/transactions", {
      method: "POST",
      body: JSON.stringify({
        items: cart.items,
        custom_data: { ...signed, sig: signature },
        ...(cart.discountId ? { discount_id: cart.discountId } : {}),
      }),
    });
    if (!response.ok) {
      console.error("Paddle study transaction failed", response.status, (await response.text()).slice(0, 500));
      return json(502, { error: "Checkout could not be started. Please try again later." });
    }
    const transactionId = ((await response.json()) as { data?: { id?: unknown } }).data?.id;
    if (typeof transactionId !== "string" || !transactionId.startsWith("txn_")) return json(502, { error: "Checkout could not be started. Please try again later." });
    return json(200, {
      transactionId,
      successUrl: studyReturnUrl(origin, body.returnTo).toString(),
      clientToken: settings.clientToken,
      sandbox: settings.mode === "sandbox",
    });
  } catch { return json(502, { error: "Checkout could not be started. Please try again later." }); }
}

// ---------------------------------------------------------------------------------------------------------------------
// Webhook: Paddle events → entitlement rows
// ---------------------------------------------------------------------------------------------------------------------

type OrderData = { userId: string | null; board: string | null; level: string | null; until: string | null; subject: string | null; name: string | null; topics: string[] | null; sig: string | null };

/** Reads the order details our checkout put in custom_data, dropping anything that is not the shape we wrote. */
export function readOrderData(customData: unknown): OrderData {
  const data = obj(customData);
  const userId = str(data.user_id);
  const board = str(data.board), level = str(data.level), until = str(data.until), subject = str(data.subject), name = str(data.name);
  const topics = Array.isArray(data.topics) && data.topics.length <= maxPackageTopics && data.topics.every((id) => typeof id === "string" && slug.test(id)) ? [...new Set(data.topics as string[])] : null;
  return {
    userId: userId && uuid.test(userId) ? userId : null,
    board: board && /^[a-z0-9-]{1,40}$/.test(board) ? board : null,
    level: level && levelPattern.test(level) ? level : null,
    until: until && day.test(until) ? until : null,
    subject: subject && sellableSubjects.includes(subject) ? subject : null,
    name: name ? name.slice(0, 60) : null,
    topics: topics?.length ? topics : null,
    sig: typeof data.sig === "string" && /^[0-9a-f]{64}$/.test(data.sig) ? data.sig : null,
  };
}

const encoder = new TextEncoder();
const hex = (bytes: ArrayBuffer) => [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
async function mac(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, encoder.encode(message)));
}

/**
 * The signature our checkout puts on an order: an HMAC of everything the webhook will store (who, board, level, the sitting's end date, a package's
 * subject, name and topics) and of the exact prices in the cart, so details signed for one cart cannot be reused on a cheaper one. The key is the
 * Paddle API key, which only the server has.
 */
export const orderSignature = (secret: string, mode: CatalogMode, data: OrderData, priceIds: readonly string[]): Promise<string> =>
  mac(secret, JSON.stringify(["learnerkits-study-v1", mode, data.userId, data.board, data.level, data.until, data.subject, data.name, data.topics, [...priceIds].sort()]));

/** True when the order details carry a valid signature for exactly these prices. */
export async function orderIsSigned(secret: string, mode: CatalogMode, data: OrderData, priceIds: readonly string[]): Promise<boolean> {
  if (!data.sig) return false;
  const expected = await orderSignature(secret, mode, data, priceIds);
  let difference = 0;
  for (let i = 0; i < expected.length; i++) difference |= expected.charCodeAt(i) ^ data.sig.charCodeAt(i);
  return difference === 0;
}

export type EntitlementWrite = {
  environment: CatalogMode; userId: string; kind: "pass" | "package"; billing: StudyBilling; subject: string; board: string | null; level: string | null;
  packageSize: string | null; packageName: string | null; topics: string[] | null; source: string; priceId: string; customerId: string | null;
  status: string; startsAt: string; endsAt: string | null; updatedAt: string;
};

type Recognised = { priceId: string; sku: Sku };

/** The Exam Prep prices in a webhook's items (each item names its price as `price.id` or `price_id`). */
export function recognisedItems(mode: CatalogMode, items: unknown): Recognised[] {
  if (!Array.isArray(items)) return [];
  const found: Recognised[] = [];
  for (const item of items) {
    const entry = obj(item);
    const priceId = str(obj(entry.price).id) ?? str(entry.price_id);
    const sku = priceId ? skuForPrice(mode, priceId) : undefined;
    if (priceId && sku) found.push({ priceId, sku });
  }
  return found;
}

const twelveMonthsAfter = (from: Date) => new Date(Date.UTC(from.getUTCFullYear() + 1, from.getUTCMonth(), Math.min(from.getUTCDate(), 28), from.getUTCHours(), from.getUTCMinutes(), from.getUTCSeconds()));

export type PurchaseInput = {
  mode: CatalogMode; source: string; items: Recognised[]; data: OrderData; userId: string; customerId: string | null; status: string;
  startsAt: Date; /** The end of a monthly plan that is cancelled or scheduled to be, else null. */ subscriptionEnd: Date | null; updatedAt: string;
};

/** The rows to store for what was bought. Anything we cannot trust (a package with no readable topics) is reported, not stored. */
export function writesForPurchase(input: PurchaseInput): { writes: EntitlementWrite[]; problems: string[] } {
  const { mode, source, items, data, userId, customerId, status, startsAt, subscriptionEnd, updatedAt } = input;
  const writes: EntitlementWrite[] = [];
  const problems: string[] = [];
  const base = { environment: mode, userId, source, customerId, status, startsAt: startsAt.toISOString(), updatedAt };
  for (const { priceId, sku } of items) {
    if (sku.kind === "pass") {
      let endsAt: Date | null = subscriptionEnd;
      if (sku.billing === "once") {
        const until = data.until && Number.isFinite(Date.parse(`${data.until}T23:59:59Z`)) ? sittingEnd({ endsOn: data.until }) : null;
        // A one-time pass always carries the sitting the student chose; without a believable one, give a year rather than nothing or for ever.
        // A pass paid for just as its sitting ends still gets a week, so it is never dead on arrival.
        const week = new Date(startsAt.getTime() + 7 * 86_400_000);
        endsAt = until && until.getTime() <= startsAt.getTime() + 1500 * 86_400_000 ? (until < week ? week : until) : twelveMonthsAfter(startsAt);
      }
      writes.push({ ...base, kind: "pass", billing: sku.billing, subject: sku.subject, board: data.board, level: data.level, packageSize: null, packageName: null, topics: null, priceId, endsAt: endsAt?.toISOString() ?? null });
    } else {
      if (!data.subject || !data.topics) { problems.push(`package ${priceId} has no readable subject or topics`); continue; }
      // The size that was paid for must be the size these topics are sold as: a Starter price never opens more than 5 topics.
      if (packageTier(data.topics.length)?.size !== sku.size) { problems.push(`package ${priceId} holds ${data.topics.length} topics, which is not a ${sku.size} package`); continue; }
      const endsAt = sku.billing === "once" ? sixMonthsAfter(startsAt) : subscriptionEnd;
      writes.push({ ...base, kind: "package", billing: sku.billing, subject: data.subject, board: null, level: null, packageSize: sku.size, packageName: data.name, topics: data.topics, priceId, endsAt: endsAt?.toISOString() ?? null });
    }
  }
  return { writes, problems };
}

const dateOr = (value: unknown, fallback: Date): Date => {
  const time = typeof value === "string" ? Date.parse(value) : NaN;
  return Number.isFinite(time) ? new Date(time) : fallback;
};

export type WebhookDeps = {
  admin: Admin;
  mode: CatalogMode;
  /** The key the checkout signed orders with (the Paddle API key). */
  secret: string;
  /** Loads a subscription from Paddle (used when a payment arrives before its subscription event). */
  fetchSubscription: (id: string) => Promise<Loose | null>;
  now?: Date;
};

const saveFailed = (what: string, response: Response | null) => {
  console.error(`Saving Exam Prep ${what} failed`, response?.status);
  return json(500, { error: "Could not save purchase" });
};

async function saveWrites(admin: Admin, writes: EntitlementWrite[]): Promise<Response | null> {
  for (const write of writes) {
    const response = await rpc(admin, "upsert_study_entitlement", {
      p_environment: write.environment, p_user_id: write.userId, p_kind: write.kind, p_billing: write.billing, p_subject: write.subject,
      p_board: write.board, p_level: write.level, p_package_size: write.packageSize, p_package_name: write.packageName, p_topics: write.topics,
      p_source: write.source, p_price_id: write.priceId, p_customer_id: write.customerId, p_status: write.status,
      p_starts_at: write.startsAt, p_ends_at: write.endsAt, p_updated_at: write.updatedAt,
    }).catch(() => null);
    if (!response?.ok) { if (response) console.error("study entitlement rpc", (await response.text()).slice(0, 300)); return saveFailed("purchase", response); }
  }
  return null;
}

async function saveSubscription(deps: WebhookDeps, subscription: Loose, items: Recognised[], fallbackCustomData: unknown): Promise<Response> {
  const { admin, mode } = deps;
  const now = deps.now ?? new Date();
  const id = str(subscription.id), status = str(subscription.status);
  if (!id || !status || !["active", "trialing", "past_due", "paused", "canceled"].includes(status)) return json(200, { ignored: true });
  const change = obj(subscription.scheduled_change);
  const end = change.action === "cancel" ? str(change.effective_at) : str(subscription.canceled_at);
  const subscriptionEnd = end && Number.isFinite(Date.parse(end)) ? new Date(end) : null;
  const updatedAt = dateOr(subscription.updated_at, now).toISOString();
  // The order details normally ride on the subscription; when they do not (a payment arrived first), use the transaction's.
  const own = readOrderData(subscription.custom_data);
  const data = own.sig || !fallbackCustomData ? own : readOrderData(fallbackCustomData);
  const verified = Boolean(data.userId) && await orderIsSigned(deps.secret, mode, data, items.map((item) => item.priceId));
  if (data.userId && !verified) console.error("Exam Prep subscription not stored: its order details are missing or not signed by this site", id);
  if (!data.userId || !verified) {
    // Nothing we can trust to create a purchase from (e.g. a change made in Paddle's portal): only update a subscription we already know.
    const response = await rpc(admin, "set_study_entitlement_state", { p_environment: mode, p_source: id, p_status: status, p_ends_at: subscriptionEnd?.toISOString() ?? null, p_updated_at: updatedAt }).catch(() => null);
    return response?.ok ? json(200, { ok: true }) : saveFailed("subscription", response);
  }
  const { writes, problems } = writesForPurchase({
    mode, source: id, items, data, userId: data.userId, customerId: str(subscription.customer_id), status,
    startsAt: dateOr(subscription.started_at ?? subscription.created_at, now), subscriptionEnd, updatedAt,
  });
  for (const problem of problems) console.error("Exam Prep subscription ignored:", problem);
  const failed = await saveWrites(admin, writes);
  return failed ?? json(200, { ok: true, saved: writes.length });
}

/**
 * Handles an Exam Prep webhook event, or returns null when the event is not about Exam Prep (so LearnerKits Premium handling runs).
 * - subscription.*       a monthly pass or package: stored by price, so each subject in the cart is its own row
 * - transaction.completed a one-time purchase, stored once for its transaction; a subscription payment re-reads its subscription
 * - adjustment.*         a full approved refund or chargeback ends the one-time purchase made in that transaction
 */
export async function studyWebhook(deps: WebhookDeps, type: string, payload: unknown): Promise<Response | null> {
  const data = obj(payload);
  const { admin, mode } = deps;
  const now = deps.now ?? new Date();

  if (type === "adjustment.created" || type === "adjustment.updated") {
    const transactionId = str(data.transaction_id);
    const final = (data.action === "refund" || data.action === "chargeback") && data.status === "approved" && data.type === "full";
    if (!final || !transactionId?.startsWith("txn_")) return json(200, { ignored: true });
    const at = dateOr(data.updated_at ?? data.created_at, now).toISOString();
    const response = await rpc(admin, "set_study_entitlement_state", { p_environment: mode, p_source: transactionId, p_status: "refunded", p_ends_at: at, p_updated_at: at }).catch(() => null);
    return response?.ok ? json(200, { ok: true }) : saveFailed("refund", response);
  }

  const items = recognisedItems(mode, data.items);
  if (!items.length) return null;

  if (type.startsWith("subscription.")) return saveSubscription(deps, data, items, null);

  if (type === "transaction.completed") {
    const transactionId = str(data.id);
    if (!transactionId || data.status !== "completed") return json(200, { ignored: true });
    const order = readOrderData(data.custom_data);
    if (typeof data.subscription_id === "string") {
      // A payment on a monthly plan. The subscription events carry the details; read it here in case they have not arrived.
      const subscription = await deps.fetchSubscription(data.subscription_id);
      if (!subscription) return json(502, { error: "Could not load subscription" });
      const subscribed = recognisedItems(mode, subscription.items);
      return saveSubscription(deps, subscription, subscribed.length ? subscribed : items, data.custom_data);
    }
    if (!order.userId || !await orderIsSigned(deps.secret, mode, order, items.map((item) => item.priceId))) {
      console.error("Exam Prep purchase not stored: its order details are missing or not signed by this site", transactionId);
      return json(200, { ignored: true });
    }
    const oneTime = items.filter((item) => item.sku.billing === "once");
    const { writes, problems } = writesForPurchase({
      mode, source: transactionId, items: oneTime, data: order, userId: order.userId, customerId: str(data.customer_id), status: "active",
      startsAt: dateOr(data.billed_at ?? data.created_at, now), subscriptionEnd: null, updatedAt: dateOr(data.updated_at, now).toISOString(),
    });
    for (const problem of problems) console.error("Exam Prep purchase ignored:", problem);
    const failed = await saveWrites(admin, writes);
    return failed ?? json(200, { ok: true, saved: writes.length });
  }
  return null;
}

// Used by the customer portal: the customer and subscriptions behind a student's active Exam Prep purchases.
export function portalTargets(rows: readonly StudyRow[], now: Date = new Date()): { customerId: string | null; subscriptionIds: string[] } {
  const live = rows.filter((row) => isStudyActive(row, now) || row.billing === "monthly");
  const customerId = (live.find((row) => row.provider_customer_id) ?? rows.find((row) => row.provider_customer_id))?.provider_customer_id ?? null;
  return { customerId, subscriptionIds: [...new Set(live.filter((row) => row.source.startsWith("sub_") && row.provider_customer_id === customerId).map((row) => row.source))] };
}
