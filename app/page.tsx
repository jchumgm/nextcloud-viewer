import { getSnapshot } from "@/lib/snapshot";
import { addDays, todayWarsaw } from "@/lib/dates";
import { buildMonth } from "@/lib/grid";
import type { CalendarSource } from "@/lib/settings";
import Board from "./components/Board";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Optional extra calendars: NEXTCAL_PRESETS=[{"id":"a","label":"A","base":"...","token":"...","publicPath":"..."}]
function readPresets(): CalendarSource[] {
  const base: CalendarSource[] = [
    { id: "default", label: "Domyślny (z konfiguracji)" },
  ];
  const raw = process.env.NEXTCAL_PRESETS;
  if (!raw) return base;
  try {
    const arr = JSON.parse(raw) as CalendarSource[];
    if (!Array.isArray(arr)) return base;
    return [
      ...base,
      ...arr.filter((p) => p && p.id && p.label && p.id !== "default"),
    ];
  } catch {
    return base;
  }
}

export default async function Page() {
  const today = todayWarsaw();
  const grid = buildMonth(today.y, today.m - 1, today);
  let initial: Awaited<ReturnType<typeof getSnapshot>> | null = null;
  try {
    initial = await getSnapshot({
      start: grid.firstDay,
      end: addDays(grid.lastDay, 1),
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[page] getSnapshot failed:", msg);
    initial = null;
  }
  const presets = readPresets();
  return <Board initial={initial} presets={presets} />;
}
