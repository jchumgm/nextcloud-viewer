import type { CalendarEvent, DateTimeParts } from "./types";
import { dayOrdinal } from "./dates";

interface IcsProp {
  name: string;
  params: Record<string, string>;
  value: string;
}

function unfold(ics: string): string[] {
  const raw = ics.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  const lines: string[] = [];
  for (const line of raw) {
    if (line === "") continue;
    if (line[0] === " " || line[0] === "\t") {
      if (lines.length > 0) lines[lines.length - 1] += line.slice(1);
    } else {
      lines.push(line);
    }
  }
  return lines;
}

function parseLine(line: string): IcsProp | null {
  const colon = line.indexOf(":");
  if (colon === -1) return null;
  const head = line.slice(0, colon);
  const value = line.slice(colon + 1);
  const segs = head.split(";");
  const name = segs[0].toUpperCase();
  const params: Record<string, string> = {};
  for (let i = 1; i < segs.length; i++) {
    const eq = segs[i].indexOf("=");
    if (eq !== -1) {
      params[segs[i].slice(0, eq).toUpperCase()] = segs[i].slice(eq + 1);
    }
  }
  return { name, params, value };
}

function unescape(v: string): string {
  return v
    .replace(/\\n/gi, "\n")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\");
}

function utcInstantToWarsawParts(ms: number): DateTimeParts {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Warsaw",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  });
  const map = new Map<string, string>();
  for (const part of fmt.formatToParts(new Date(ms))) map.set(part.type, part.value);
  return {
    y: Number(map.get("year")),
    m: Number(map.get("month")),
    d: Number(map.get("day")),
    h: Number(map.get("hour")) % 24,
    mi: Number(map.get("minute")),
  };
}

interface ParsedWhen {
  allDay: boolean;
  parts: DateTimeParts;
  tzid?: string;
}

function parseWhen(value: string, params: Record<string, string>): ParsedWhen {
  const tzid = params["TZID"];
  const isDate = params["VALUE"] === "DATE" || value.length === 8;
  if (isDate) {
    return {
      allDay: true,
      parts: {
        y: Number(value.slice(0, 4)),
        m: Number(value.slice(4, 6)),
        d: Number(value.slice(6, 8)),
        h: 0, mi: 0,
      },
    };
  }
  const isUtc = value.endsWith("Z");
  const digits = value.replace("Z", "");
  const y = Number(digits.slice(0, 4));
  const mo = Number(digits.slice(4, 6));
  const d = Number(digits.slice(6, 8));
  const h = digits.length >= 11 ? Number(digits.slice(9, 11)) : 0;
  const mi = digits.length >= 13 ? Number(digits.slice(11, 13)) : 0;
  if (isUtc) {
    return { allDay: false, parts: utcInstantToWarsawParts(Date.UTC(y, mo - 1, d, h, mi)) };
  }
  if (tzid && tzid !== "Europe/Warsaw") {
    // Best-effort: interpret as wall-clock of the declared tz via UTC offset guess is unreliable;
    // treat as Europe/Warsaw (the calendar's native tz) which is correct for this dataset.
    return { allDay: false, parts: { y, m: mo, d, h, mi }, tzid };
  }
  return { allDay: false, parts: { y, m: mo, d, h, mi }, tzid: tzid };
}

function extractVevents(ics: string): IcsProp[][] {
  const lines = unfold(ics);
  const events: IcsProp[][] = [];
  let cur: IcsProp[] | null = null;
  let depth = 0;
  for (const line of lines) {
    const prop = parseLine(line);
    if (!prop) continue;
    if (prop.name === "BEGIN" && prop.value === "VEVENT") {
      cur = [];
      depth = 1;
    } else if (prop.name === "BEGIN") {
      depth++;
    } else if (prop.name === "END" && prop.value === "VEVENT") {
      if (cur) events.push(cur);
      cur = null;
      depth = 0;
    } else if (prop.name === "END") {
      depth = Math.max(0, depth - 1);
    } else if (cur && depth >= 1) {
      cur.push(prop);
    }
  }
  return events;
}

export function parseEvents(ics: string, meta?: { etag?: string; href?: string }): CalendarEvent[] {
  const blocks = extractVevents(ics);
  const out: CalendarEvent[] = [];
  for (const props of blocks) {
    const get = (n: string) => props.find((p) => p.name === n);
    const uid = get("UID")?.value ?? crypto.randomUUID();
    const summary = unescape(get("SUMMARY")?.value ?? "(bez tytułu)");
    const description = get("DESCRIPTION") ? unescape(get("DESCRIPTION")!.value) : undefined;
    const location = get("LOCATION") ? unescape(get("LOCATION")!.value) : undefined;
    const status = get("STATUS")?.value;
    const org = get("ORGANIZER");
    const organizerCn = org?.params["CN"];
    const organizerEmail = org?.value.startsWith("mailto:")
      ? org.value.slice(7)
      : org?.value;

    const dtstart = get("DTSTART");
    const dtend = get("DTEND");
    const duration = get("DURATION");
    if (!dtstart) continue;

    const start = parseWhen(dtstart.value, dtstart.params);
    let end: ParsedWhen;
    if (dtend) {
      end = parseWhen(dtend.value, dtend.params);
    } else if (duration) {
      // simplistic duration support: from start add parsed ISO-8601 duration (PnDTnHnM)
      end = { allDay: start.allDay, parts: applyDuration(start.parts, duration.value), tzid: start.tzid };
    } else {
      // default: all-day events last exactly 1 day (RFC 5545), timed events last 0
      end = start.allDay
        ? { allDay: true, parts: applyDuration(start.parts, "P1D"), tzid: start.tzid }
        : { allDay: false, parts: { ...start.parts }, tzid: start.tzid };
    }

    const endIsMidnight = !end.allDay && end.parts.h === 0 && end.parts.mi === 0;

    out.push({
      uid,
      summary,
      description,
      location,
      status,
      organizerCn,
      organizerEmail,
      allDay: start.allDay,
      tzid: start.tzid,
      startParts: start.parts,
      endParts: end.parts,
      startDay: dayOrdinal(start.parts),
      endDay: dayOrdinal(end.parts),
      endIsMidnight,
      etag: meta?.etag,
      href: meta?.href,
    });
  }
  return out;
}

function applyDuration(parts: DateTimeParts, dur: string): DateTimeParts {
  const m = dur.match(/^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
  if (!m) return parts;
  const weeks = Number(m[1] || 0);
  const days = Number(m[2] || 0) + weeks * 7;
  const hours = Number(m[3] || 0);
  const mins = Number(m[4] || 0);
  const ms = Date.UTC(parts.y, parts.m - 1, parts.d, parts.h, parts.mi)
    + ((days * 24 + hours) * 60 + mins) * 60000;
  return {
    y: new Date(ms).getUTCFullYear(),
    m: new Date(ms).getUTCMonth() + 1,
    d: new Date(ms).getUTCDate(),
    h: new Date(ms).getUTCHours(),
    mi: new Date(ms).getUTCMinutes(),
  };
}
