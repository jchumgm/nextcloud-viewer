import type { DateTimeParts } from "./types";

export const MONTHS_NOMINATIVE = [
  "Styczeń", "Luty", "Marzec", "Kwiecień", "Maj", "Czerwiec",
  "Lipiec", "Sierpień", "Wrzesień", "Październik", "Listopad", "Grudzień",
];

export const MONTHS_GENITIVE = [
  "stycznia", "lutego", "marca", "kwietnia", "maja", "czerwca",
  "lipca", "sierpnia", "września", "października", "listopada", "grudnia",
];

// Monday-first ordering
export const WEEKDAYS_LONG = [
  "Poniedziałek", "Wtorek", "Środa", "Czwartek", "Piątek", "Sobota", "Niedziela",
];

export const WEEKDAYS_SHORT = ["Pn", "Wt", "Śr", "Cz", "Pt", "So", "Nd"];

export const WEEKDAYS_MIN = ["pon", "wt", "śr", "czw", "pt", "sob", "ndz"];

// --- tz-independent calendar arithmetic (UTC-based, no DST drift) ---

export function toUtcMs(p: DateTimeParts | { y: number; m: number; d: number }): number {
  return Date.UTC(p.y, p.m - 1, p.d);
}

export function msToParts(ms: number): DateTimeParts {
  return {
    y: new Date(ms).getUTCFullYear(),
    m: new Date(ms).getUTCMonth() + 1,
    d: new Date(ms).getUTCDate(),
    h: new Date(ms).getUTCHours(),
    mi: new Date(ms).getUTCMinutes(),
  };
}

export function addDays(p: { y: number; m: number; d: number }, n: number): DateTimeParts {
  return msToParts(toUtcMs(p) + n * 86400000);
}

/** JS getUTCDay: 0=Sun..6=Sat -> Monday-first index 0..6 */
export function weekdayMonFirst(p: { y: number; m: number; d: number }): number {
  return (new Date(toUtcMs(p)).getUTCDay() + 6) % 7;
}

export function isWeekend(p: { y: number; m: number; d: number }): boolean {
  const w = weekdayMonFirst(p);
  return w === 5 || w === 6;
}

export function dayOrdinal(p: { y: number; m: number; d: number }): number {
  return p.y * 10000 + p.m * 100 + p.d;
}

export function partsEqual(
  a: { y: number; m: number; d: number },
  b: { y: number; m: number; d: number }
): boolean {
  return a.y === b.y && a.m === b.m && a.d === b.d;
}

/** Current date in Europe/Warsaw (works in any browser/server tz). */
export function warsawNow(): DateTimeParts {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Warsaw",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  });
  const map = new Map<string, string>();
  for (const part of fmt.formatToParts(new Date())) {
    map.set(part.type, part.value);
  }
  return {
    y: Number(map.get("year")),
    m: Number(map.get("month")),
    d: Number(map.get("day")),
    h: Number(map.get("hour")) % 24,
    mi: Number(map.get("minute")),
  };
}

export function todayWarsaw(): DateTimeParts {
  const n = warsawNow();
  return { y: n.y, m: n.m, d: n.d, h: 0, mi: 0 };
}

// --- formatting (Polish) ---

export function formatLongDate(p: { y: number; m: number; d: number }): string {
  return `${p.d} ${MONTHS_GENITIVE[p.m - 1]} ${p.y}`;
}

export function formatMonthYear(p: { y: number; m: number; d: number }): string {
  return `${MONTHS_NOMINATIVE[p.m - 1]} ${p.y}`;
}

export function formatRange(
  start: DateTimeParts,
  end: DateTimeParts,
  allDay: boolean
): string {
  const sameDay = dayOrdinal(start) === dayOrdinal(end);
  const s = `${start.d} ${MONTHS_GENITIVE[start.m - 1]} ${start.y}`;
  if (allDay) {
    if (sameDay) return s;
    return `${s} – ${end.d} ${MONTHS_GENITIVE[end.m - 1]} ${end.y}`;
  }
  const t = (p: DateTimeParts) =>
    `${String(p.h).padStart(2, "0")}:${String(p.mi).padStart(2, "0")}`;
  if (sameDay) return `${s}, ${t(start)}–${t(end)}`;
  return `${s}, ${t(start)} – ${end.d} ${MONTHS_GENITIVE[end.m - 1]} ${end.y}, ${t(end)}`;
}

export function formatClock(p: DateTimeParts): string {
  return `${String(p.h).padStart(2, "0")}:${String(p.mi).padStart(2, "0")}`;
}

/** "poniedziałek" for a given parts */
export function weekdayLong(p: { y: number; m: number; d: number }): string {
  return WEEKDAYS_LONG[weekdayMonFirst(p)];
}

export function weekdayShort(p: { y: number; m: number; d: number }): string {
  return WEEKDAYS_SHORT[weekdayMonFirst(p)];
}

/** Serial day number (days since 1970-01-01) — tz-independent, safe for arithmetic. */
export function serial(p: { y: number; m: number; d: number }): number {
  return Math.floor(Date.UTC(p.y, p.m - 1, p.d) / 86400000);
}

/** Convert a YYYYMMDD ordinal integer back to a serial day number. */
export function ordinalToSerial(ord: number): number {
  return serial({
    y: Math.floor(ord / 10000),
    m: Math.floor(ord / 100) % 100,
    d: ord % 100,
  });
}

/** Last day-of-month (1-31) for a given year and 1-based month. */
export function lastDayOfMonth(year: number, month1: number): number {
  return new Date(Date.UTC(year, month1, 0)).getUTCDate();
}

/** Add a number of months to a 0-based month, returning {y, m} (m 0-based). */
export function addMonths(year: number, month0: number, delta: number): { y: number; m: number } {
  let m = month0 + delta;
  let y = year;
  while (m < 0) { m += 12; y--; }
  while (m > 11) { m -= 12; y++; }
  return { y, m };
}
