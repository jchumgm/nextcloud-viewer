import "server-only";
import type { CalendarSnapshot, DateTimeParts } from "./types";
import { getCalendarMeta, getEvents, type CalendarOverride } from "./caldav";

export async function getSnapshot(opts?: {
  start?: DateTimeParts;
  end?: DateTimeParts; // exclusive boundary
  sinceCtag?: string;
  calendar?: CalendarOverride;
}): Promise<CalendarSnapshot> {
  const start = opts?.start ?? defaultStart();
  const end = opts?.end ?? defaultEnd(start);
  const over = opts?.calendar;

  const calendar = await getCalendarMeta(over);

  if (opts?.sinceCtag && calendar.ctag && opts.sinceCtag === calendar.ctag) {
    return {
      changed: false,
      calendar,
      ctag: calendar.ctag,
      generatedAt: new Date().toISOString(),
      window: { start, end },
      events: [],
    };
  }

  const events = await getEvents(start, end, over);
  return {
    changed: true,
    calendar,
    ctag: calendar.ctag,
    generatedAt: new Date().toISOString(),
    window: { start, end },
    events,
  };
}

function defaultStart(): DateTimeParts {
  const n = new Date();
  return { y: n.getFullYear(), m: n.getMonth() + 1, d: n.getDate(), h: 0, mi: 0 };
}

function defaultEnd(start: DateTimeParts): DateTimeParts {
  const ms = Date.UTC(start.y, start.m - 1, start.d) + 31 * 86400000;
  return {
    y: new Date(ms).getUTCFullYear(),
    m: new Date(ms).getUTCMonth() + 1,
    d: new Date(ms).getUTCDate(),
    h: 0, mi: 0,
  };
}
