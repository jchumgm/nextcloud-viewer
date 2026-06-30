import { NextResponse } from "next/server";
import { getSnapshot } from "@/lib/snapshot";
import { addDays, todayWarsaw } from "@/lib/dates";
import type { DateTimeParts } from "@/lib/types";
import type { CalendarOverride } from "@/lib/caldav";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function parseDate(s: string | null): DateTimeParts | undefined {
  const m = s?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return undefined;
  return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]), h: 0, mi: 0 };
}

function overrideFromQuery(url: URL): CalendarOverride | undefined {
  const base = url.searchParams.get("base");
  const token = url.searchParams.get("token");
  const publicPath = url.searchParams.get("publicPath");
  if (!base && !token && !publicPath) return undefined;
  return { base: base ?? undefined, token: token ?? undefined, publicPath: publicPath ?? undefined };
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const start = parseDate(url.searchParams.get("start")) ?? todayWarsaw();
  const endParam = parseDate(url.searchParams.get("end"));
  const end = endParam ?? addDays(start, 31);
  const sinceCtag = url.searchParams.get("ctag") ?? undefined;
  const calendar = overrideFromQuery(url);

  try {
    const snap = await getSnapshot({ start, end, sinceCtag, calendar });
    return NextResponse.json(snap, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[api/calendar] error:", msg);
    if (/Brak zmiennej środowiskowej/.test(msg)) {
      return NextResponse.json({ error: msg }, { status: 503 });
    }
    const status = /nie jest dozwolony|Nieprawidłowy/.test(msg) ? 403 : 502;
    return NextResponse.json({ error: msg }, { status });
  }
}
