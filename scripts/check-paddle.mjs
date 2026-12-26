// `npm run check:paddle`: verifies the Paddle values in .env.local against Paddle itself for the
// mode selected by PADDLE_TEST_MODE (or pass "sandbox" / "live" to check the other set).
// Read-only: it only lists/fetches, never creates or changes anything in Paddle.
import { existsSync } from "node:fs";
import { resolvePaddle } from "../lib/billing/paddle-config.ts";
import { premiumPrice } from "../lib/premium/copy.ts";
import { launchActive, launchEndsOn } from "../lib/study/pricing.ts";
import { bundleDiscountPercent, catalogIds, launchDiscountPercent, sellableSubjects, skus } from "../lib/billing/study-catalog.ts";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const requested = process.argv[2];
const env = { ...process.env };
if (requested === "sandbox" || requested === "live") env.PADDLE_TEST_MODE = requested === "sandbox" ? "true" : "false";
const paddle = resolvePaddle(env);
const webhookUrl = `${(env.NEXT_PUBLIC_SITE_URL && !/localhost/.test(env.NEXT_PUBLIC_SITE_URL) ? env.NEXT_PUBLIC_SITE_URL : "https://www.learnerkits.com").replace(/\/$/, "")}/api/billing/webhook`;
let failures = 0;
const ok = (message) => console.log(`  ✓ ${message}`);
const fail = (message) => { failures++; console.log(`  ✗ ${message}`); };
const warn = (message) => console.log(`  ! ${message}`);

console.log(`\nPaddle ${paddle.mode.toUpperCase()} configuration (${paddle.mode === "sandbox" ? "test cards" : "real payments"})`);
for (const problem of paddle.problems) fail(problem);

const api = async (path) => {
  const response = await fetch(`${paddle.apiBase}${path}`, { headers: { Authorization: `Bearer ${paddle.apiKey}`, "Paddle-Version": "1" } });
  const body = await response.json().catch(() => ({}));
  return response.ok ? body.data : Promise.reject(new Error(body.error?.detail || `HTTP ${response.status}`));
};

if (paddle.apiKey) {
  if (paddle.priceId) {
    try {
      const price = await api(`/prices/${paddle.priceId}`);
      const amount = `${(Number(price.unit_price.amount) / 100).toFixed(2)} ${price.unit_price.currency_code}`;
      const cycle = price.billing_cycle ? `every ${price.billing_cycle.frequency} ${price.billing_cycle.interval}` : "one-time";
      (price.status === "active" ? ok : fail)(`price ${paddle.priceId}: ${amount} ${cycle} (${price.status})`);
      if (price.trial_period) warn(`price has a trial (${price.trial_period.frequency} ${price.trial_period.interval}); the site doesn't advertise one`);
    } catch (error) { fail(`price ${paddle.priceId}: ${error.message}`); }
  }
  if (paddle.discountId) {
    try {
      const discount = await api(`/discounts/${paddle.discountId}`);
      const length = discount.recur ? (discount.maximum_recurring_intervals ? `${discount.maximum_recurring_intervals} billing periods` : "forever") : "first payment only";
      (discount.status === "active" ? ok : fail)(`discount ${paddle.discountId}: ${discount.amount}${discount.type === "percentage" ? "%" : ""} off, ${length} (${discount.status})`);
      if (discount.restrict_to?.length && paddle.priceId && !discount.restrict_to.includes(paddle.priceId)) fail("discount is restricted to other prices/products than PADDLE_*_PRICE_ID");
      // The site advertises the discount for premiumPrice.discountMonths payments (lib/premium/copy.ts).
      if (!discount.recur || discount.maximum_recurring_intervals !== premiumPrice.discountMonths) {
        fail(`the site says the discount lasts ${premiumPrice.discountMonths} months, but in Paddle it lasts ${length}; edit the discount (Recurring on, ${premiumPrice.discountMonths} billing periods)`);
      }
    } catch (error) { fail(`discount ${paddle.discountId}: ${error.message}`); }
  }
  try {
    const destinations = await api("/notification-settings");
    const destination = destinations.find((item) => item.destination === webhookUrl);
    if (!destination) fail(`no notification destination for ${webhookUrl}`);
    else {
      const events = new Set(destination.subscribed_events.map((event) => event.name));
      const missing = ["subscription.created", "subscription.updated", "subscription.canceled", "transaction.completed", "adjustment.created", "adjustment.updated"].filter((name) => !events.has(name));
      (destination.active ? ok : fail)(`webhook ${webhookUrl} (${destination.active ? "active" : "inactive"})`);
      if (destination.traffic_source === "simulation") fail("webhook usage type is Simulation only; set it to Platform so real events arrive");
      if (missing.length) fail(`webhook is missing events: ${missing.join(", ")}`);
      if (paddle.webhookSecret && !paddle.webhookSecret.startsWith(`pdl_${destination.id}_`)) warn("webhook secret doesn't look like this destination's secret key");
    }
  } catch (error) { warn(`could not read webhooks (${error.message}); check Events → Notifications manually`); }
}

// Exam Prep subject passes and packages (lib/billing/study-catalog.ts): every price id must exist in this environment, be active,
// and charge what the buy page shows. A wrong id would sell the wrong thing, so this is the check to run before opening checkout.
if (paddle.apiKey) {
  const ids = catalogIds[paddle.mode];
  console.log(`\nExam Prep catalog (${Object.keys(ids.prices).length} of ${skus.length} prices listed for ${paddle.mode})`);
  for (const item of skus) {
    const id = ids.prices[item.sku];
    if (!id) { (item.kind === "pass" && !sellableSubjects.includes(item.subject) ? warn : fail)(`${item.sku}: no price id listed`); continue; }
    try {
      const price = await api(`/prices/${id}`);
      const cents = Number(price.unit_price.amount);
      const recurring = Boolean(price.billing_cycle);
      const problems = [];
      if (price.status !== "active") problems.push(`status is ${price.status}`);
      if (cents !== item.listCents || price.unit_price.currency_code !== "USD") problems.push(`is ${cents / 100} ${price.unit_price.currency_code}, the site expects the list price ${item.listCents / 100} USD (run npm run paddle:offer)`);
      if (recurring !== (item.billing === "monthly") || (recurring && (price.billing_cycle.interval !== "month" || price.billing_cycle.frequency !== 1))) problems.push(`billing cycle is ${recurring ? `${price.billing_cycle.frequency} ${price.billing_cycle.interval}` : "one-time"}, the site expects ${item.billing === "monthly" ? "monthly" : "one-time"}`);
      if (price.trial_period) problems.push("has a trial period");
      (problems.length ? fail : ok)(`${item.sku} ${id}${problems.length ? `: ${problems.join("; ")}` : ""}`);
    } catch (error) { fail(`${item.sku} ${id}: ${error.message}`); }
  }
  // Every Exam Prep cart carries a discount (lib/billing/study.ts), because Paddle holds the list prices and students pay half.
  const allPrices = skus.map((item) => ids.prices[item.sku]).filter(Boolean);
  const passPrices = skus.filter((item) => item.kind === "pass").map((item) => ids.prices[item.sku]).filter(Boolean);
  const discounts = [
    ["launchDiscount", "launch discount", launchDiscountPercent, allPrices, "every Exam Prep price"],
    ["bundleDiscount", "bundle discount", bundleDiscountPercent, passPrices, "the subject passes"],
  ];
  if (launchActive()) ok(`launch offer runs until ${launchEndsOn} (lib/study/pricing.ts); after that carts carry no discount and students pay the list prices above`);
  else warn(`the launch offer ended on ${launchEndsOn}: carts no longer carry a discount, so students now pay the list prices; the discounts below only keep existing monthly plans at their price`);
  for (const [key, label, percent, covers, coversText] of discounts) {
    if (!ids[key]) { fail(`no ${label} id listed in lib/billing/study-catalog.ts, so checkout stays closed (run npm run paddle:offer ${paddle.mode} --apply)`); continue; }
    try {
      const discount = await api(`/discounts/${ids[key]}`);
      const problems = [];
      if (discount.status !== "active") problems.push(`status is ${discount.status}`);
      if (discount.type !== "percentage" || Number(discount.amount) !== percent) problems.push(`is ${discount.amount} ${discount.type}, the code expects ${percent}% off`);
      if (!discount.recur || discount.maximum_recurring_intervals) problems.push("does not repeat every billing period, so a monthly plan would go back to the list price");
      if (discount.enabled_for_checkout) problems.push("is enabled for checkout, so anyone could add it; the server should be the only one to apply it");
      if (!covers.every((id) => discount.restrict_to?.includes(id)) || discount.restrict_to?.some((id) => !covers.includes(id))) problems.push(`does not apply to exactly ${coversText}`);
      (problems.length ? fail : ok)(`${label} ${ids[key]}: ${percent}% off${problems.length ? `: ${problems.join("; ")}` : ""}`);
    } catch (error) { fail(`${label} ${ids[key]}: ${error.message}`); }
  }
}
warn("the API key also needs Transactions: write and Customer portal sessions: write (not checkable without creating data)");

console.log(failures ? `\n${failures} problem(s) found.\n` : "\nAll checks passed.\n");
process.exit(failures ? 1 : 0);
