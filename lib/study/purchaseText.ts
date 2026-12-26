// Plain-words descriptions of what a student has bought, for the buy page, the return banner and the plan strip. Pure.
import type { StudyEntitlementRow } from "@/lib/billing/study-entitlement";
import { formatEnd } from "./sittings";

const subjectName = (subject: string) => `${subject[0]?.toUpperCase() ?? ""}${subject.slice(1)}`;
const plural = (count: number, one: string) => `${count} ${count === 1 ? one : `${one}s`}`;

/** "30 June 2027" from a stored timestamp, or null when there is no end date. */
export function endDateText(endsAt: string | null): string | null {
  const time = endsAt ? Date.parse(endsAt) : NaN;
  return Number.isFinite(time) ? formatEnd(new Date(time).toISOString().slice(0, 10)) : null;
}

/** When access stops, in a few words: "open until 30 June 2027", "renews every month" or "ends on 26 January 2027" (a cancelled plan). */
export function accessText(row: Pick<StudyEntitlementRow, "billing" | "ends_at">): string {
  const end = endDateText(row.ends_at);
  if (row.billing === "monthly") return end ? `ends on ${end}` : "renews every month";
  return end ? `open until ${end}` : "open";
}

/** "Chemistry subject pass, open until 30 June 2027" or "Package of 6 physics topics, renews every month". */
export function describePurchase(row: Pick<StudyEntitlementRow, "kind" | "billing" | "subject" | "topics" | "package_name" | "ends_at">): string {
  const what = row.kind === "pass"
    ? `${subjectName(row.subject)} subject pass`
    : `${row.package_name ? `“${row.package_name}”, a ` : "A "}package of ${plural(row.topics?.length ?? 0, `${row.subject} topic`)}`;
  return `${what}, ${accessText(row)}`;
}
