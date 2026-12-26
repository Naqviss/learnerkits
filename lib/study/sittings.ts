// The exam sittings an "until my exam" subject pass can run to. A pass ends on the last day of the month in which the
// student's chosen exam series finishes, so the date they see before paying is the date access really stops.
// Pure and dependency-free: the buy page and the Worker (lib/billing/study.ts) both use it, and the Worker re-checks the choice.

export type Series = { id: string; name: string; /** The month (1-12) in which the series finishes. */ endMonth: number };
export type Sitting = {
  /** "2027-may-jun": the year and the series id. */
  id: string;
  /** "May/June 2027". */
  label: string;
  /** The last day access runs, as "YYYY-MM-DD". */
  endsOn: string;
};

const january: Series = { id: "jan", name: "January", endMonth: 1 };
const mayJune: Series = { id: "may-jun", name: "May/June", endMonth: 6 };
const octNov: Series = { id: "oct-nov", name: "October/November", endMonth: 11 };

/** The series each exam board runs in a year, in calendar order. A board that is not listed has no "until my exam" pass yet. */
export const seriesByBoard: Readonly<Record<string, readonly Series[]>> = {
  cambridge: [mayJune, octNov],
  pearson: [january, mayJune, octNov],
};

/** True for a board that has series. A plain `in` or lookup would also match names such as "constructor". */
export const hasSeries = (board: string): boolean => Object.hasOwn(seriesByBoard, board);

const pad = (value: number) => String(value).padStart(2, "0");
const lastDay = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();
const dayOf = (now: Date) => `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-${pad(now.getUTCDate())}`;

/** The next `count` sittings of a board that have not finished yet, soonest first. Empty for a board with no series. */
export function sittingsFrom(board: string, now: Date, count = 4): Sitting[] {
  if (!hasSeries(board)) return [];
  const series = seriesByBoard[board];
  const today = dayOf(now);
  const found: Sitting[] = [];
  for (let year = now.getUTCFullYear(); year <= now.getUTCFullYear() + 3 && found.length < count; year++) {
    for (const item of series) {
      const endsOn = `${year}-${pad(item.endMonth)}-${pad(lastDay(year, item.endMonth))}`;
      if (endsOn < today || found.length >= count) continue;
      found.push({ id: `${year}-${item.id}`, label: `${item.name} ${year}`, endsOn });
    }
  }
  return found;
}

/** The sitting with this id, if it is one a student could still choose today. The Worker uses a longer list than the page shows. */
export const findSitting = (board: string, id: string, now: Date, count = 6): Sitting | null =>
  sittingsFrom(board, now, count).find((sitting) => sitting.id === id) ?? null;

/** The moment access stops: the end of the last day of the sitting's month, in UTC. */
export const sittingEnd = (sitting: Pick<Sitting, "endsOn">): Date => new Date(`${sitting.endsOn}T23:59:59.000Z`);

/** "30 June 2027". */
export function formatEnd(endsOn: string): string {
  const [year, month, day] = endsOn.split("-").map(Number);
  return `${day} ${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][month - 1]} ${year}`;
}

/** Six calendar months after a date (a 31st becomes the last day of a shorter month). Used for the one-time "6 months" package. */
export function sixMonthsAfter(from: Date): Date {
  const year = from.getUTCFullYear(), month = from.getUTCMonth() + 6;
  const targetYear = year + Math.floor(month / 12), targetMonth = month % 12;
  const day = Math.min(from.getUTCDate(), lastDay(targetYear, targetMonth + 1));
  return new Date(Date.UTC(targetYear, targetMonth, day, from.getUTCHours(), from.getUTCMinutes(), from.getUTCSeconds()));
}
