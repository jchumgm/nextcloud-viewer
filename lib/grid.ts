import type { CalendarEvent, DateTimeParts } from "./types";
import {
  addDays,
  dayOrdinal,
  isWeekend,
  lastDayOfMonth,
  serial,
  weekdayMonFirst,
} from "./dates";
import { colorForEvent } from "./colors";
import { formatClock } from "./dates";

export interface DayCell {
  parts: DateTimeParts;
  ordinal: number; // YYYYMMDD integer (monotonic, safe for ordering)
  inMonth: boolean;
  isToday: boolean;
  isWeekend: boolean;
  isPast: boolean;
  dayNum: string;
}

export interface MonthGrid {
  year: number;
  month: number; // 0-11
  weeks: DayCell[][]; // each row is exactly 7 cells (Mon..Sun)
  firstDay: DateTimeParts;
  lastDay: DateTimeParts; // inclusive last visible day
}

export interface Segment {
  key: string;
  event: CalendarEvent;
  accent: string;
  startCol: number; // 0-6 within the week
  endCol: number; // 0-6 within the week (inclusive)
  lane: number; // vertical stack index
  continuesLeft: boolean; // event started in a previous week (flat left edge)
  continuesRight: boolean; // event continues into next week (flat right edge)
  isStart: boolean; // this segment contains the event's real start
  isBlock: boolean; // all-day or multi-day → solid bar
  timeLabel?: string; // for timed single-day segments
}

export interface WeekLayout {
  cells: DayCell[];
  segments: Segment[];
  lanes: number;
}

/** Build a Monday-first month grid padded to whole weeks. */
export function buildMonth(year: number, month: number, today: DateTimeParts): MonthGrid {
  const first: DateTimeParts = { y: year, m: month + 1, d: 1, h: 0, mi: 0 };
  const lead = weekdayMonFirst(first); // padding days before the 1st
  const gridStart = addDays(first, -lead);

  const dim = lastDayOfMonth(year, month + 1);
  const last: DateTimeParts = { y: year, m: month + 1, d: dim, h: 0, mi: 0 };
  const trail = 6 - weekdayMonFirst(last); // padding days after the last
  const gridEnd = addDays(last, trail);

  const todayOrd = dayOrdinal(today);
  const endSerial = serial(gridEnd);
  const weeks: DayCell[][] = [];
  let cur = gridStart;
  while (serial(cur) <= endSerial) {
    const row: DayCell[] = [];
    for (let i = 0; i < 7; i++) {
      const ord = dayOrdinal(cur);
      row.push({
        parts: { ...cur },
        ordinal: ord,
        inMonth: cur.m === month + 1 && cur.y === year,
        isToday: ord === todayOrd,
        isWeekend: isWeekend(cur),
        isPast: ord < todayOrd,
        dayNum: String(cur.d),
      });
      cur = addDays(cur, 1);
    }
    weeks.push(row);
  }
  return { year, month, weeks, firstDay: gridStart, lastDay: gridEnd };
}

/** Inclusive last day an event is present on, computed via real date arithmetic. */
function lastParts(ev: CalendarEvent): DateTimeParts {
  if (ev.allDay || ev.endIsMidnight) return addDays(ev.endParts, -1);
  return ev.endParts;
}

/** Lay events out as per-week segments with non-overlapping vertical lanes. */
export function placeEvents(weeks: DayCell[][], events: CalendarEvent[]): WeekLayout[] {
  const laid: WeekLayout[] = [];

  for (let wi = 0; wi < weeks.length; wi++) {
    const cells = weeks[wi];
    const weekStartSerial = serial(cells[0].parts);
    const weekEndSerial = serial(cells[6].parts);

    interface Cand {
      event: CalendarEvent;
      accent: string;
      startCol: number;
      endCol: number;
      continuesLeft: boolean;
      continuesRight: boolean;
      isStart: boolean;
      isBlock: boolean;
      timeLabel?: string;
    }
    const cands: Cand[] = [];

    for (const event of events) {
      const startSerial = serial(event.startParts);
      const lastS = lastParts(event);
      const lastSerial = serial(lastS);
      if (lastSerial < weekStartSerial || startSerial > weekEndSerial) continue;

      const segStart = Math.max(startSerial, weekStartSerial);
      const segEnd = Math.min(lastSerial, weekEndSerial);
      const continuesLeft = startSerial < weekStartSerial;
      const continuesRight = lastSerial > weekEndSerial;
      const isBlock = event.allDay || lastSerial > startSerial;

      cands.push({
        event,
        accent: colorForEvent(event.organizerCn || event.summary),
        startCol: segStart - weekStartSerial,
        endCol: segEnd - weekStartSerial,
        continuesLeft,
        continuesRight,
        isStart: !continuesLeft,
        isBlock,
        timeLabel: !isBlock ? formatClock(event.startParts) : undefined,
      });
    }

    // longer/earlier events claim lower lanes so overlaps stack cleanly
    cands.sort((a, b) => a.startCol - b.startCol || b.endCol - a.endCol);
    const laneEnd: number[] = [];
    const segments: Segment[] = [];
    for (const c of cands) {
      let lane = 0;
      while (lane < laneEnd.length && laneEnd[lane] >= c.startCol) lane++;
      laneEnd[lane] = c.endCol;
      segments.push({
        key: `${c.event.uid}-${wi}-${lane}`,
        ...c,
        lane,
      });
    }
    laid.push({ cells, segments, lanes: laneEnd.length });
  }

  return laid;
}
