// `npm run paddle:catalog` — creates the Exam Prep catalog (subject passes, packages and the bundle discount) in Paddle SANDBOX,
// mirroring the live catalog in docs/paddle-catalog.md, and prints the ids to paste into lib/billing/study-catalog.ts.
// It never touches the live account: the live catalog already exists. Without --create it only shows what it would make.
import { existsSync } from "node:fs";
import { resolvePaddle } from "../lib/billing/paddle-config.ts";
import { bundleDiscountPercent, catalogIds, launchDiscountPercent, skus } from "../lib/billing/study-catalog.ts";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const paddle = resolvePaddle({ ...process.env, PADDLE_TEST_MODE: "true" });
const create = process.argv.includes("--create");
if (!paddle.apiKey) { console.error("PADDLE_SANDBOX_API_KEY is not set (or is not a sandbox key)."); process.exit(1); }
if (Object.keys(catalogIds.sandbox.prices).length) { console.error("lib/billing/study-catalog.ts already lists sandbox prices; nothing to create."); process.exit(1); }

const subjectNames = { chemistry: "Chemistry", physics: "Physics", biology: "Biology", maths: "Mathematics" };
const sizeNames = { starter: "Starter package (no board)", standard: "Standard package (no board)", library: "Full subject library (no board)" };
const sizeRange = { starter: "up to 5 topics", standard: "6 to 12 topics", library: "every topic in one subject" };

const products = [
  ...Object.entries(subjectNames).map(([subject, name]) => ({
    key: `pass:${subject}`, name: `${name} subject pass`,
    description: `Full ${name} exam preparation for one board and qualification: every syllabus topic, lessons, practice questions, timed checks and the AI tutor.`,
    custom_data: { kind: "subject-pass", subject },
  })),
  ...Object.entries(sizeNames).map(([size, name]) => ({
    key: `package:${size}`, name,
    description: `A custom or ready-made study package of ${sizeRange[size]} for students without an exam board: lessons, practice, checks and the AI tutor.`,
    custom_data: { kind: "package", tier: size === "library" ? "full" : size },
  })),
];
const planNames = {
  pass: { once: ["Until my exam", "until exam (one-time)", "exam"], monthly: ["Monthly", "monthly", "month"] },
  package: { once: ["6 months", "6 months (one-time)", "half"], monthly: ["Monthly", "monthly", "month"] },
};

console.log(`Paddle SANDBOX catalog (${create ? "creating" : "dry run; add --create to make these"})`);
for (const product of products) console.log(`  product  ${product.name}`);
for (const item of skus) console.log(`  price    ${item.sku}  $${(item.listCents / 100).toFixed(2)} list ${item.billing === "once" ? "one-time" : "monthly"}`);
console.log(`  discount Launch offer: ${launchDiscountPercent}% off every price; bundle: ${bundleDiscountPercent}% off the subject passes (not enabled for checkout)`);
if (!create) process.exit(0);

const api = async (path, body) => {
  const response = await fetch(`${paddle.apiBase}${path}`, { method: "POST", headers: { Authorization: `Bearer ${paddle.apiKey}`, "Content-Type": "application/json", "Paddle-Version": "1" }, body: JSON.stringify(body) });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`${path}: ${result.error?.detail ?? response.status}`);
  return result.data;
};

const productIds = {};
for (const product of products) {
  const { key, ...fields } = product;
  productIds[key] = (await api("/products", { ...fields, tax_category: "standard" })).id;
}
const prices = {};
for (const item of skus) {
  const productKey = item.kind === "pass" ? `pass:${item.subject}` : `package:${item.size}`;
  const [name, detail, plan] = planNames[item.kind][item.billing];
  const label = item.kind === "pass" ? `${subjectNames[item.subject]} pass` : `${item.size[0].toUpperCase()}${item.size.slice(1)} package`;
  prices[item.sku] = (await api("/prices", {
    product_id: productIds[productKey], name, description: `${label} · ${detail}`,
    unit_price: { amount: String(item.listCents), currency_code: "USD" },
    billing_cycle: item.billing === "monthly" ? { interval: "month", frequency: 1 } : null,
    quantity: { minimum: 1, maximum: 1 }, tax_mode: "location", custom_data: { plan },
  })).id;
}
const percentOff = async (description, amount, restrictTo) => (await api("/discounts", {
  description, type: "percentage", amount: String(amount), recur: true, enabled_for_checkout: false, restrict_to: restrictTo,
})).id;
const launchDiscount = await percentOff("Launch offer: 50% off Exam Prep", launchDiscountPercent, skus.map((item) => prices[item.sku]));
const bundleDiscount = await percentOff("Launch offer plus subject bundle: 65% off from 3 subjects", bundleDiscountPercent, skus.filter((item) => item.kind === "pass").map((item) => prices[item.sku]));
console.log("\nPaste into catalogIds.sandbox in lib/billing/study-catalog.ts:\n");
console.log(JSON.stringify({ prices, launchDiscount, bundleDiscount }, null, 2));
