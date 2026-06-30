import "server-only";
import type { CalendarEvent, CalendarInfo, DateTimeParts } from "./types";
import { parseEvents } from "./ics";

const BASE = (process.env.NEXTCAL_BASE ?? "").replace(/\/$/, "");
const TOKEN = process.env.NEXTCAL_TOKEN ?? "";
const PUBLIC_PATH = process.env.NEXTCAL_PUBLIC_PATH?.trim() ?? "public-calendars";

export interface CalendarOverride {
  base?: string;
  token?: string;
  publicPath?: string;
}

// Hosts the server is allowed to proxy (SSRF guard). Always includes the
// configured base host; widen via NEXTCAL_ALLOWED_HOSTS=host1,host2.
const ALLOWED_HOSTS = Array.from(
  new Set(
    [
      (() => {
        try {
          return BASE ? new URL(BASE).host.toLowerCase() : "";
        } catch {
          return "";
        }
      })(),
      ...(process.env.NEXTCAL_ALLOWED_HOSTS ?? "")
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean),
    ].filter(Boolean)
  )
);

function assertAllowedHost(base: string): void {
  let host: string;
  try {
    host = new URL(base).host.toLowerCase();
  } catch {
    throw new Error("Nieprawidłowy adres serwera");
  }
  if (!ALLOWED_HOSTS.includes(host)) {
    throw new Error(`Host „${host}” nie jest dozwolony (NEXTCAL_ALLOWED_HOSTS)`);
  }
}

function buildUrl(over?: CalendarOverride): string {
  const base = (over?.base ?? BASE).replace(/\/$/, "");
  if (!base) throw new Error("Brak zmiennej środowiskowej: NEXTCAL_BASE");
  if (over?.base) assertAllowedHost(base);
  const token = over?.token ?? TOKEN;
  if (!token) throw new Error("Brak zmiennej środowiskowej: NEXTCAL_TOKEN");
  const publicPath = over?.publicPath ?? PUBLIC_PATH;
  return `${base}/remote.php/dav/${publicPath}/${token}`;
}

function unescapeXml(s: string): string {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, "&");
}

function firstTag(xml: string, localName: string): string | undefined {
  const re = new RegExp(`<\\w*:?${localName}[^>]*>([\\s\\S]*?)<\\/\\w*:?${localName}>`);
  const m = xml.match(re);
  return m ? unescapeXml(m[1].trim()) : undefined;
}

async function dav(
  method: string,
  body: string,
  headers: Record<string, string> = {},
  over?: CalendarOverride
): Promise<string> {
  const res = await fetch(buildUrl(over), {
    method,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      ...headers,
    },
    body,
    cache: "no-store",
    next: { revalidate: 0 },
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`CalDAV ${method} ${res.status}: ${text.slice(0, 300)}`);
  }
  return text;
}

const PROPFIND_BODY = `<?xml version="1.0" encoding="utf-8"?>
<d:propfind xmlns:d="DAV:" xmlns:cal="urn:ietf:params:xml:ns:caldav" xmlns:cs="http://calendarserver.org/ns/" xmlns:nc="http://nextcloud.org/ns" xmlns:x1="http://apple.com/ns/ical/" xmlns:x2="http://nextcloud.com/ns">
  <d:prop>
    <d:displayname/>
    <d:owner/>
    <x1:calendar-color/>
    <cs:getctag/>
    <d:sync-token/>
    <x2:owner-displayname/>
  </d:prop>
</d:propfind>`;

export async function getCalendarMeta(over?: CalendarOverride): Promise<CalendarInfo> {
  const xml = await dav("PROPFIND", PROPFIND_BODY, { Depth: "0" }, over);
  const ownerHref = firstTag(xml, "owner") ?? firstTag(xml, "href");
  const ownerDisplay = firstTag(xml, "owner-displayname");
  return {
    displayName: firstTag(xml, "displayname") ?? "Kalendarz",
    color: (firstTag(xml, "calendar-color") ?? "#9750A4").toUpperCase(),
    ownerDisplayName: ownerDisplay,
    ctag: firstTag(xml, "getctag"),
    syncToken: firstTag(xml, "sync-token"),
    ...(ownerHref ? {} : {}),
  };
}

function fmtUtc(ms: number): string {
  return new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function reportBody(startMs: number, endMs: number): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<cal:calendar-query xmlns:d="DAV:" xmlns:cal="urn:ietf:params:xml:ns:caldav">
  <d:prop>
    <d:getetag/>
    <cal:calendar-data/>
  </d:prop>
  <cal:filter>
    <cal:comp-filter name="VCALENDAR">
      <cal:comp-filter name="VEVENT">
        <cal:time-range start="${fmtUtc(startMs)}" end="${fmtUtc(endMs)}"/>
      </cal:comp-filter>
    </cal:comp-filter>
  </cal:filter>
</cal:calendar-query>`;
}

function splitResponses(xml: string): string[] {
  const out: string[] = [];
  const re = /<(\w*:?response)[\s>][\s\S]*?<\/\1>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml)) !== null) out.push(m[0]);
  return out;
}

export async function getEvents(
  start: DateTimeParts,
  end: DateTimeParts,
  over?: CalendarOverride
): Promise<CalendarEvent[]> {
  const startMs = Date.UTC(start.y, start.m - 1, start.d, start.h, start.mi);
  const endMs = Date.UTC(end.y, end.m - 1, end.d, end.h, end.mi);
  const xml = await dav("REPORT", reportBody(startMs, endMs), { Depth: "1" }, over);

  const events: CalendarEvent[] = [];
  for (const block of splitResponses(xml)) {
    const etagRaw = firstTag(block, "getetag");
    const etag = etagRaw ? etagRaw.replace(/^"|"$/g, "") : undefined;
    const href = firstTag(block, "href");
    const data = firstTag(block, "calendar-data");
    if (!data) continue;
    for (const ev of parseEvents(data, { etag, href })) events.push(ev);
  }
  return events;
}
