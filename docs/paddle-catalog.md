# Paddle catalog (live)

Created 2026-12-25 in the **live** Paddle account. Prices in Paddle are LIST prices (USD), twice what a student pays: since 2026-12-27 every Exam Prep price carries a 50% launch offer until 2027-06-30, which is a Paddle discount the site's server adds to every checkout while the offer runs (see "Discounts"), so students pay half the list price. From 2027-07-01 new purchases are charged the list price (the server stops adding the discount); a monthly plan bought during the offer keeps its discount for as long as it runs. List prices can be changed in Paddle at any time with `npm run paddle:offer`. Since 2026-12-26 the site's Exam Prep checkout sells these products (see "How checkout uses this" below); the old "LearnerKits Premium" monthly plan is unchanged and is still sold by its own button.

Paddle sandbox has a copy of the same catalog (created by `npm run paddle:catalog`); both sets of ids are in `lib/billing/study-catalog.ts`, which is the only place the site reads them from. `npm run check:paddle [sandbox|live]` checks every id, amount, billing cycle and discount against Paddle, and `npm run paddle:offer sandbox|live [--apply]` brings Paddle's list prices and discounts in line with the code (a dry run unless `--apply` is given).

Board and qualification are not separate products: the checkout records them on each purchase (Paddle `custom_data`), so new boards need no new Paddle products.

## Subject passes (board students)

One product per subject. "Until my exam" is a one-time payment; the app ends access after the student's exam session. "Monthly" renews every month.

| Product | Product ID | Until my exam ($48 list, $24 after the launch offer; one-time) | Monthly ($8 list, $4) |
|---|---|---|---|
| Chemistry subject pass | `pro_01mapxqs1fr5qz45kbtqkad76w` | `pri_01mapxqsq8e8prk2vz18skw083` | `pri_01mapxqt0qfvpjhfp4wh3zhcwb` |
| Physics subject pass | `pro_01mapxqtev04p2w4vkgpxg74z0` | `pri_01mapxqtr6nxdqqjpdnbxw6rj7` | `pri_01mapxqv2zpkb68q8q6x94barh` |
| Biology subject pass | `pro_01mapxqvgaz5hb91mgv0gkpsh4` | `pri_01mapxqvw1nbqegz4h7pyvav0w` | `pri_01mapxqw6zqymt6vc9d17zr9ws` |
| Mathematics subject pass | `pro_01mapxqwp66k7eq8sj9v1fcmbz` | `pri_01mapxqx49zxrf2npw34ymg77v` | `pri_01mapxqxfp91h0e3nsy9jkmwdx` |

## No-board packages

One product per package size. Ready-made packages (for example "University Chemistry bridge") and packages a student builds are both sold as the size that fits their topic count; the chosen topics are recorded on the purchase.

| Product | Product ID | 6 months (one-time) | Monthly |
|---|---|---|---|
| Starter package, up to 5 topics | `pro_01mapxqxxxmgnn6s7fxkqg1ydx` | $18 list, $9 · `pri_01mapxqya1ndmhhb3d0bbty1fm` | $4 list, $2 · `pri_01mapxqym38gj79qw2zwwy3m2a` |
| Standard package, 6–12 topics | `pro_01mapxqz1h148rznfyt0cxa91b` | $30 list, $15 · `pri_01mapxqzeet18rrb12btshw1ax` | $6 list, $3 · `pri_01mapxqzv00zewvjn6qh44qyzf` |
| Full subject library | `pro_01mapxr077wyz0cx0t1a5b22q4` | $48 list, $24 · `pri_01mapxr1avb3a1brytghq8y936` | $8 list, $4 · `pri_01mapxr1rx6ypb1sqw0kxr5538` |

## Discounts

Paddle takes one discount per checkout, so the bundle discount already contains the launch offer. Neither can be typed in as a code: the site's server adds one to every Exam Prep cart.

| Discount | ID | Rule |
|---|---|---|
| Launch offer: 50% off Exam Prep | `dsc_01mat03s8d9mrd0kpv4er9tv02` | Percentage, applies to every Exam Prep price, repeats on monthly renewals (no limit), so a monthly plan keeps its price for as long as it runs. Added to every package cart and to every pass cart with fewer than 3 subjects, until 2027-06-30 (UTC, inclusive). |
| Launch offer plus subject bundle: 65% off from 3 subjects | `dsc_01mapxr275vy87nwpakzvwej42` | Percentage, applies only to the subject-pass prices, repeats on monthly renewals. 50% launch offer then 30% bundle saving is 65% off the list price. Added instead of the one above when the cart has 3 or more subjects, until 2027-06-30 (not reachable until a third subject opens). The bundle saving is part of the launch offer, so it ends with it. |

Sandbox has the same two (`catalogIds.sandbox`).

**The offer ends by itself.** `launchEndsOn` in `lib/study/pricing.ts` is the one place the last day is set. The Worker decides from its own clock: up to and including that day (UTC) every cart carries a discount; after it, carts carry none and Paddle charges the list price. The buy screens read the browser's clock the same way (a page built before the last day corrects itself once the offer has ended), and show the list price alone after it. Nothing in Paddle needs to change on that day, and the discounts stay in Paddle so that monthly plans bought during the offer keep their price. To extend the offer, change `launchEndsOn` (and the dates in the Terms and Refund Policy, which read it) and deploy. To change the percentage, edit `launchPercent` in `lib/study/pricing.ts` and `launchDiscountPercent`/`bundleDiscountPercent` in `lib/billing/study-catalog.ts`, then run `npm run paddle:offer live`; anyone already subscribed keeps the discount they were sold at.

## Existing (unchanged)

- LearnerKits Premium `pro_01m6z215nyrnhvc504r40j4b9j`, Monthly $10 `pri_01m6z22h1z199twq056009r2q3`, discount `dsc_01m6z24hay1hejwyns08sjmtch` (51%, repeats for 6 billing periods; set on 2026-12-27 to match the site, which promises 6 months).

## How checkout uses this

- The browser sends only a description of the order (subjects, billing choice, board, level, exam sitting, or package topics). `POST /api/billing/checkout` with an `order` validates it, picks the price ids from the catalog for the active environment, adds the launch discount (50%), or the launch-plus-bundle discount (65%) at 3 or more subjects, so Paddle charges half the list price, and creates the Paddle transaction with `custom_data` carrying the verified user id, board, level, the sitting's end date and, for a package, its topics. Prices never come from the browser.
- Paddle.js runs in the browser with a public token, so a student could open a checkout of their own with any `custom_data`. The checkout therefore signs the details that decide what is stored (user, board, level, the sitting's end date, a package's subject, name and topics) together with the cart's exact price ids, using the Paddle API key as the HMAC key. The webhook stores nothing from a purchase whose signature does not verify, and a package never opens more topics than its size allows. Rotating the Paddle API key invalidates transactions that were created but not yet paid.
- Paddle.js opens that transaction. After paying, Paddle sends the student back to `/en/exam-prep?...&purchase=success`, which waits for the webhook and then says what was unlocked.
- `POST /api/billing/webhook` stores each purchased item in `public.study_entitlements` (migration `202612260001_study_entitlements.sql`): `transaction.completed` for one-time purchases, `subscription.*` for monthly plans, and a full approved refund or chargeback (`adjustment.*`) ends a one-time purchase. A price that is in this catalog can never reach the Premium `subscriptions` table.
- "Until my exam" passes end on the last day of the month the chosen exam series finishes (`lib/study/sittings.ts`); the one-time package runs 6 months from payment; monthly plans run until cancelled (a cancellation scheduled for the end of the period keeps access until then).
- A subject pass opens its whole subject for any board and level (board and level are recorded for information). A package opens exactly the topics named when it was bought.
- The environment column keeps sandbox purchases from ever unlocking anything when `PADDLE_TEST_MODE=false`.

## Before opening checkout in production

1. Apply `supabase/migrations/202612260001_study_entitlements.sql` (Supabase SQL editor or `supabase db push`) **before** deploying the Worker.
2. `npm run check:paddle live` must pass the "Exam Prep catalog" section. The webhook destination must subscribe to `transaction.completed`, `subscription.*` and `adjustment.created`/`adjustment.updated` (the check verifies this).
3. Deploy the Worker, then set `NEXT_PUBLIC_PREMIUM_ENABLED=true` in the build and `PREMIUM_ENABLED=true` for the Worker.
4. `checkoutComingSoon` in `lib/billing/premium.ts` is `false` (Paddle approved live checkout on 2026-12-27), so the live site takes real payments for Premium and for Exam Prep passes and packages once steps 1 to 3 are done. Set it back to `true` to show "Checkout opens soon" again. A missing `study_entitlements` table makes `POST /api/billing/checkout` answer 503 for Exam Prep orders, so no payment can start before step 1.
5. A refund of a monthly plan's payment does not end the plan by itself: cancel the subscription in Paddle, and its `subscription.canceled` event ends access.

## Known limits

- Keep `PADDLE_TEST_MODE=false` on the public site once it is live: in test mode anyone can "buy" with Paddle's public test cards (those rows are ignored after the switch, but they would unlock things while test mode is on).
- The 30% bundle discount is applied by our server, but Paddle.js could in principle be asked to add the discount to a different cart. Signed orders keep the *entitlement* honest, not the amount charged; watch discount use in Paddle if bundle sales start.
- If `transaction.completed` could not be saved (database down) and Paddle retries it after a refund of the same payment, the retried purchase is stored as active. Replaying a refund from Paddle's dashboard fixes it.
- Items removed from a multi-item subscription through the Paddle API are not ended individually; cancelling the whole subscription ends all of them.
- A student who holds LearnerKits Premium is not sold passes or packages (Premium already includes them).
