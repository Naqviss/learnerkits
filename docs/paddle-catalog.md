# Paddle catalog (live)

Created 2026-12-25 in the **live** Paddle account. Prices are the placeholder prices from the prototypes (USD) and can be changed in Paddle at any time. The site's checkout is not connected to these products yet; it still sells the old "LearnerKits Premium" monthly plan.

Board and qualification are not separate products: the checkout records them on each purchase (Paddle `custom_data`), so new boards need no new Paddle products.

## Subject passes (board students)

One product per subject. "Until my exam" is a one-time payment; the app ends access after the student's exam session. "Monthly" renews every month.

| Product | Product ID | Until my exam ($24, one-time) | Monthly ($4) |
|---|---|---|---|
| Chemistry subject pass | `pro_01mapxqs1fr5qz45kbtqkad76w` | `pri_01mapxqsq8e8prk2vz18skw083` | `pri_01mapxqt0qfvpjhfp4wh3zhcwb` |
| Physics subject pass | `pro_01mapxqtev04p2w4vkgpxg74z0` | `pri_01mapxqtr6nxdqqjpdnbxw6rj7` | `pri_01mapxqv2zpkb68q8q6x94barh` |
| Biology subject pass | `pro_01mapxqvgaz5hb91mgv0gkpsh4` | `pri_01mapxqvw1nbqegz4h7pyvav0w` | `pri_01mapxqw6zqymt6vc9d17zr9ws` |
| Mathematics subject pass | `pro_01mapxqwp66k7eq8sj9v1fcmbz` | `pri_01mapxqx49zxrf2npw34ymg77v` | `pri_01mapxqxfp91h0e3nsy9jkmwdx` |

## No-board packages

One product per package size. Ready-made packages (for example "University Chemistry bridge") and packages a student builds are both sold as the size that fits their topic count; the chosen topics are recorded on the purchase.

| Product | Product ID | 6 months (one-time) | Monthly |
|---|---|---|---|
| Starter package, up to 5 topics | `pro_01mapxqxxxmgnn6s7fxkqg1ydx` | $9 · `pri_01mapxqya1ndmhhb3d0bbty1fm` | $2 · `pri_01mapxqym38gj79qw2zwwy3m2a` |
| Standard package, 6–12 topics | `pro_01mapxqz1h148rznfyt0cxa91b` | $15 · `pri_01mapxqzeet18rrb12btshw1ax` | $3 · `pri_01mapxqzv00zewvjn6qh44qyzf` |
| Full subject library | `pro_01mapxr077wyz0cx0t1a5b22q4` | $24 · `pri_01mapxr1avb3a1brytghq8y936` | $4 · `pri_01mapxr1rx6ypb1sqw0kxr5538` |

## Discount

| Discount | ID | Rule |
|---|---|---|
| Subject bundle: 30% off | `dsc_01mapxr275vy87nwpakzvwej42` | Percentage, applies only to the subject-pass prices, repeats on monthly renewals. Not available as a code at checkout: the site's server adds it when the cart has 3 or more subjects. |

## Existing (unchanged)

- LearnerKits Premium `pro_01m6z215nyrnhvc504r40j4b9j`, Monthly $10 `pri_01m6z22h1z199twq056009r2q3`, discount `dsc_01m6z24hay1hejwyns08sjmtch` (51%).
