// What a student's Exam Prep purchases unlock. One definition of "is this purchase still active?" for the Worker (to stop a
// double purchase) and the browser (to unlock lessons). Pure: no React, no network.

export type StudyEntitlementRow = {
  kind: "pass" | "package";
  billing: "once" | "monthly";
  subject: string;
  board: string | null;
  level: string | null;
  package_size: string | null;
  package_name: string | null;
  topics: string[] | null;
  status: string;
  starts_at: string;
  ends_at: string | null;
};

/** The columns the browser and the Worker read from public.study_entitlements. */
export const studyEntitlementColumns = "kind,billing,subject,board,level,package_size,package_name,topics,status,starts_at,ends_at";

// Like LearnerKits Premium: Paddle keeps a subscription "active" until the end of a period already paid for, even after the
// student cancels, and "past_due" while it retries a failed renewal, so both keep access. Paused, cancelled and refunded do not.
const activeStatuses = new Set(["active", "trialing", "past_due"]);

/** True while the purchase gives access: a live status and an end date (an exam series, six months, a cancellation) that has not passed. */
export function isStudyActive(row: Pick<StudyEntitlementRow, "status" | "ends_at">, now: Date = new Date()): boolean {
  if (!activeStatuses.has(row.status)) return false;
  if (!row.ends_at) return true;
  const ends = Date.parse(row.ends_at);
  return Number.isFinite(ends) && ends > now.getTime();
}

export const activeRows = (rows: readonly StudyEntitlementRow[], now: Date = new Date()) => rows.filter((row) => isStudyActive(row, now));

/** The subjects a student holds an active subject pass for. A pass opens the whole subject, whatever board it was bought for. */
export function passSubjectsOf(rows: readonly StudyEntitlementRow[], now: Date = new Date()): Set<string> {
  return new Set(activeRows(rows, now).filter((row) => row.kind === "pass").map((row) => row.subject));
}

/** The topics (concept ids) the student's active packages open in one subject. Empty when they have none. */
export function packageTopicsOf(rows: readonly StudyEntitlementRow[], subject: string, now: Date = new Date()): Set<string> {
  return new Set(activeRows(rows, now).filter((row) => row.kind === "package" && row.subject === subject).flatMap((row) => row.topics ?? []));
}

export type PackageCoverage = { covered: string[]; missing: string[]; complete: boolean };

/** How much of a package's topics the student has paid for: through a subject pass, or through packages that name those topics. */
export function packageCoverage(rows: readonly StudyEntitlementRow[], subject: string, conceptIds: readonly string[], now: Date = new Date()): PackageCoverage {
  if (passSubjectsOf(rows, now).has(subject)) return { covered: [...conceptIds], missing: [], complete: true };
  const owned = packageTopicsOf(rows, subject, now);
  const covered = conceptIds.filter((id) => owned.has(id));
  const missing = conceptIds.filter((id) => !owned.has(id));
  return { covered, missing, complete: missing.length === 0 && conceptIds.length > 0 };
}

/** Reads rows from the database or a cache safely: only well-formed rows are kept. */
export function cleanEntitlementRows(raw: unknown): StudyEntitlementRow[] {
  if (!Array.isArray(raw)) return [];
  const text = (value: unknown) => (typeof value === "string" ? value : null);
  const rows: StudyEntitlementRow[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    if ((row.kind !== "pass" && row.kind !== "package") || (row.billing !== "once" && row.billing !== "monthly")) continue;
    if (typeof row.subject !== "string" || typeof row.status !== "string" || typeof row.starts_at !== "string") continue;
    rows.push({
      kind: row.kind, billing: row.billing, subject: row.subject, board: text(row.board), level: text(row.level),
      package_size: text(row.package_size), package_name: text(row.package_name),
      topics: Array.isArray(row.topics) ? row.topics.filter((id): id is string => typeof id === "string") : null,
      status: row.status, starts_at: row.starts_at, ends_at: text(row.ends_at),
    });
  }
  return rows;
}
