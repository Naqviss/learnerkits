// `npm run paddle:offer sandbox|live [--apply]`: brings Paddle in line with lib/billing/study-catalog.ts and lib/premium/copy.ts.
//   - every Exam Prep price is set to its LIST amount (students pay half of it: the 50% launch offer is a Paddle discount);
//   - the launch discount (50% off every Exam Prep price) exists, and the bundle discount is 65% off the subject passes
//     (the launch offer and the 30% bundle saving together; Paddle takes one discount per checkout);
//   - the Premium discount recurs for premiumPrice.discountMonths billing periods, as the site says.
// Without --apply it only prints what it would change. It is safe to run again: it changes only what differs. Nothing is deleted, and nothing here
// touches a customer, a subscription or a transaction. When it creates the launch discount it prints the id to paste into catalogIds.
import { existsSync } from "node:fs";
import { resolvePaddle } from "../lib/billing/paddle-config.ts";
import { bundleDiscountPercent, catalogIds, launchDiscountPercent, skus } from "../lib/billing/study-catalog.ts";
import { premiumPrice } from "../lib/premium/copy.ts";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const requested = process.argv[2];
if (requested !== "sandbox" && requested !== "live") { console.error("Usage: npm run paddle:offer sandbox|live [--apply]"); process.exit(1); }
const apply = process.argv.includes("--apply");
const paddle = resolvePaddle({ ...process.env, PADDLE_TEST_MODE: requested === "sandbox" ? "true" : "false" });
if (!paddle.apiKey) { console.error(`The ${requested} Paddle API key is missing or is not a ${requested} key.`); process.exit(1); }
const ids = catalogIds[requested];

const call = async (method, path, body) => {
  const response = await fetch(`${paddle.apiBase}${path}`, {
    method, headers: { Authorization: `Bearer ${paddle.apiKey}`, "Content-Type": "application/json", "Paddle-Version": "1" }, ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`${method} ${path}: ${result.error?.detail ?? response.status}`);
  return result.data;
};
let changes = 0;
const note = (message) => { changes++; console.log(`  ${apply ? "✎" : "→"} ${message}`); };
const same = (a, b) => [...(a ?? [])].sort().join() === [...(b ?? [])].sort().join();

console.log(`Paddle ${requested.toUpperCase()}: ${apply ? "applying" : "dry run (add --apply to change)"}`);

// 1. Prices: the list amounts.
for (const item of skus) {
  const id = ids.prices[item.sku];
  if (!id) continue;
  const price = await call("GET", `/prices/${id}`);
  if (price.unit_price.amount === String(item.listCents) && price.unit_price.currency_code === "USD") continue;
  note(`${item.sku}: ${price.unit_price.amount} → ${item.listCents} cents`);
  if (apply) await call("PATCH", `/prices/${id}`, { unit_price: { amount: String(item.listCents), currency_code: "USD" } });
}

// 2. The launch discount (every Exam Prep price) and the bundle discount (subject passes only).
const allPrices = skus.map((item) => ids.prices[item.sku]).filter(Boolean);
const passPrices = skus.filter((item) => item.kind === "pass").map((item) => ids.prices[item.sku]).filter(Boolean);
const wanted = {
  launchDiscount: { description: "Launch offer: 50% off Exam Prep", amount: String(launchDiscountPercent), restrict_to: allPrices },
  bundleDiscount: { description: "Launch offer plus subject bundle: 65% off from 3 subjects", amount: String(bundleDiscountPercent), restrict_to: passPrices },
};
for (const [key, want] of Object.entries(wanted)) {
  const fields = { ...want, type: "percentage", recur: true, maximum_recurring_intervals: null, enabled_for_checkout: false };
  if (!ids[key]) {
    note(`${key}: create "${want.description}" (${want.amount}% off, repeats every billing period)`);
    if (apply) {
      const created = await call("POST", "/discounts", fields);
      console.log(`    paste into catalogIds.${requested} in lib/billing/study-catalog.ts: ${key}: "${created.id}"`);
    }
    continue;
  }
  const have = await call("GET", `/discounts/${ids[key]}`);
  const patch = {};
  if (have.status !== "active") patch.status = "active";
  if (have.type !== "percentage") patch.type = "percentage";
  if (Number(have.amount) !== Number(want.amount)) patch.amount = want.amount;
  if (!have.recur) patch.recur = true;
  if (have.recur && have.maximum_recurring_intervals !== null) patch.maximum_recurring_intervals = null;
  if (have.enabled_for_checkout) patch.enabled_for_checkout = false;
  if (!same(have.restrict_to, want.restrict_to)) patch.restrict_to = want.restrict_to;
  if (have.description !== want.description) patch.description = want.description;
  if (!Object.keys(patch).length) continue;
  note(`${key} ${ids[key]}: ${Object.keys(patch).join(", ")}`);
  if (apply) await call("PATCH", `/discounts/${ids[key]}`, patch);
}

// 3. The Premium discount lasts as many payments as the site says.
if (paddle.discountId) {
  const have = await call("GET", `/discounts/${paddle.discountId}`);
  if (!have.recur || have.maximum_recurring_intervals !== premiumPrice.discountMonths) {
    note(`Premium discount ${paddle.discountId}: ${have.recur ? `${have.maximum_recurring_intervals ?? "unlimited"} billing periods` : "first payment only"} → ${premiumPrice.discountMonths} billing periods`);
    if (apply) await call("PATCH", `/discounts/${paddle.discountId}`, { recur: true, maximum_recurring_intervals: premiumPrice.discountMonths });
  }
}

console.log(changes ? `\n${changes} change${changes === 1 ? "" : "s"} ${apply ? "made" : "to make"}.` : "\nNothing to change: Paddle already matches the code.");
