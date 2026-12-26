// Local calendar days as sortable "YYYY-MM-DD" keys, shared by the notes export and the focus log. No React or DOM.

const two = (value: number) => String(value).padStart(2, "0");

/** The student's local calendar day for a timestamp, e.g. "2026-12-26". */
export function dayKey(timestamp: number): string {
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** The day key `back` days before the day of `timestamp`. Built from calendar parts at noon, so a clock change never skips or repeats a day. */
export function dayKeyBack(timestamp: number, back: number): string {
  const date = new Date(timestamp);
  return dayKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() - back, 12).getTime());
}
