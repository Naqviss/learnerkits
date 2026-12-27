import { bank } from "./make";

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const frac = (n: number, d: number) => { const g = gcd(n, d); return d / g === 1 ? String(n / g) : `${n / g}/${d / g}`; };

export function mathematics() {
  const { list, ask, num } = bank();
  for (let a = 6; a <= 15; a++) for (const b of [6, 7, 8, 9, 12]) num(1, `What is ${a} × ${b}?`, a * b);
  for (const p of [5, 10, 20, 25, 30, 40, 50, 75]) for (const n of [40, 60, 80, 120, 200, 360]) num(1, `What is ${p}% of ${n}?`, (p * n) / 100);
  for (const a of [2, 3, 4, 5, 6, 7]) for (const x of [2, 3, 5, 7, 9]) for (const b of [4, 11]) num(2, `Solve for x: ${a}x + ${b} = ${a * x + b}`, x, "", `Subtract ${b}, then divide by ${a}.`);
  for (const [a, b] of [[1, 2], [1, 3], [1, 4], [2, 3], [3, 4], [2, 5], [3, 5], [1, 6]]) for (const [c, d] of [[1, 2], [1, 3], [1, 4], [1, 5], [2, 7]])
    ask(2, `What is ${a}/${b} + ${c}/${d}?`, frac(a * d + c * b, b * d), [frac(a + c, b + d), frac(a * c, b * d), frac(a * d + c * b + 1, b * d), frac(a * d + c * b, b + d)]);
  for (let w = 3; w <= 12; w++) for (const h of [4, 7, 10]) { num(1, `What is the area of a ${w} cm by ${h} cm rectangle?`, w * h, "cm²"); num(2, `What is the area of a triangle with base ${w} cm and height ${h} cm?`, (w * h) / 2, "cm²", "Area = ½ × base × height."); }
  for (const a of [30, 40, 50, 60, 70, 80]) for (const b of [25, 35, 45, 55, 65]) num(1, `Two angles of a triangle are ${a}° and ${b}°. What is the third?`, 180 - a - b, "°", "Angles in a triangle total 180°.");
  for (let s = 2; s <= 21; s += 1) { num(2, `What is the square root of ${s * s}?`, s); if (s <= 10) num(2, `What is ${s} cubed?`, s ** 3); }
  for (let k = 1; k <= 25; k++) { const set = [k, k + 3, k + 4, k + 8, k + 10]; num(2, `What is the mean of ${set.join(", ")}?`, k + 5); num(2, `What is the range of ${[k + 4, k, k + 10 + (k % 6), k + 3].join(", ")}?`, 10 + (k % 6)); }
  for (let n = 3; n <= 12; n++) num(3, `What is the sum of the interior angles of a polygon with ${n} sides?`, (n - 2) * 180, "°", "(n − 2) × 180°.");
  for (const a of [14, 27, 38, 49, 56, 63, 75, 87]) for (const b of [16, 29, 45, 58]) num(1, `What is ${a} + ${b}?`, a + b);
  for (const [a, b] of [[1, 2], [1, 3], [2, 3], [1, 4], [3, 5], [2, 7]]) for (const k of [3, 5, 8, 12]) num(2, `Share ${(a + b) * k} sweets in the ratio ${a}:${b}. How many are in the smaller share?`, a * k);
  for (const [a, b] of [[4, 6], [6, 8], [8, 12], [9, 12], [10, 15], [12, 18], [14, 21], [15, 20], [16, 24], [18, 24], [20, 30], [21, 28]]) {
    num(2, `What is the highest common factor of ${a} and ${b}?`, gcd(a, b));
    num(3, `What is the lowest common multiple of ${a} and ${b}?`, (a * b) / gcd(a, b));
  }
  for (const d of [3, 4, 5, 6, 7]) for (const c of [1, 2, 5, 9]) num(3, `A sequence starts ${d + c}, ${2 * d + c}, ${3 * d + c}. What is the 20th term?`, 20 * d + c, "", `The nth term is ${d}n + ${c}.`);
  for (const a of [52, 64, 81, 93, 105, 120]) for (const b of [17, 28, 39, 46]) num(1, `What is ${a} − ${b}?`, a - b);
  return list;
}
