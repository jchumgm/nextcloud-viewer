"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CalendarEvent, CalendarSnapshot, DateTimeParts } from "@/lib/types";
import { addDays, addMonths, formatMonthYear, todayWarsaw } from "@/lib/dates";
import { buildMonth, placeEvents } from "@/lib/grid";
import { plural } from "@/lib/format";
import { readableText } from "@/lib/colors";
import {
  applyLayout,
  applyTheme,
  calendarParams,
  DEFAULT_SETTINGS,
  loadSettings,
  resolveTheme,
  saveSettings,
  type CalendarOverride,
  type CalendarSource,
  type Settings,
} from "@/lib/settings";
import MonthView from "./MonthView";
import EventModal from "./EventModal";
import SettingsPanel from "./SettingsPanel";

type Status = "live" | "error";

const PAD = (n: number) => String(n).padStart(2, "0");
const iso = (p: DateTimeParts) => `${p.y}-${PAD(p.m)}-${PAD(p.d)}`;

export default function Board({
  initial,
  presets,
}: {
  initial: CalendarSnapshot | null;
  presets: CalendarSource[];
}) {
  const today = useMemo(() => todayWarsaw(), []);

  const [cursor, setCursor] = useState<{ year: number; month: number }>(() => {
    const s = initial?.window.start ?? today;
    return { year: s.y, month: s.m - 1 };
  });
  const [snap, setSnap] = useState<CalendarSnapshot | null>(initial);
  const [selected, setSelected] = useState<CalendarEvent | null>(null);
  const [status, setStatus] = useState<Status>(initial ? "live" : "error");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<number>(
    initial ? Date.parse(initial.generatedAt) : 0
  );
  const [refreshing, setRefreshing] = useState(false);

  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const grid = useMemo(
    () => buildMonth(cursor.year, cursor.month, today),
    [cursor, today]
  );
  const events = snap?.events ?? [];
  const layout = useMemo(() => placeEvents(grid.weeks, events), [grid, events]);
  const ctag = snap?.ctag;

  // Resolve the effective calendar override from settings + presets.
  const calendarOverride = useMemo<CalendarOverride | undefined>(() => {
    if (settings.calendarId === "custom") {
      const c = settings.custom;
      if (!c || !c.base || !c.token) return undefined;
      return {
        base: c.base,
        token: c.token,
        publicPath: c.publicPath || "public-calendars",
      };
    }
    const preset = presets.find((p) => p.id === settings.calendarId);
    if (!preset || preset.id === "default") return undefined;
    return {
      base: preset.base,
      token: preset.token,
      publicPath: preset.publicPath,
    };
  }, [settings, presets]);

  const fetchFull = useCallback(
    async (y: number, m: number, over?: CalendarOverride) => {
      setRefreshing(true);
      setErrorMsg(null);
      try {
        const g = buildMonth(y, m, today);
        const res = await fetch(
          `/api/calendar?start=${iso(g.firstDay)}&end=${iso(addDays(g.lastDay, 1))}` +
            calendarParams(over),
          { cache: "no-store" }
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as CalendarSnapshot;
        setSnap(data);
        setStatus("live");
        setUpdatedAt(Date.now());
      } catch (e) {
        setStatus("error");
        setErrorMsg(e instanceof Error ? e.message : String(e));
      } finally {
        setRefreshing(false);
      }
    },
    [today]
  );

  const poll = useCallback(
    async (y: number, m: number, cc?: string, over?: CalendarOverride) => {
      try {
        const g = buildMonth(y, m, today);
        const url =
          `/api/calendar?start=${iso(g.firstDay)}&end=${iso(addDays(g.lastDay, 1))}` +
          (cc ? `&ctag=${encodeURIComponent(cc)}` : "") +
          calendarParams(over);
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as CalendarSnapshot;
        setStatus("live");
        if (data.changed) setSnap(data);
        setUpdatedAt(Date.now());
      } catch {
        setStatus("error");
      }
    },
    [today]
  );

  // Load persisted settings once on mount and apply theme/layout.
  useEffect(() => {
    const s = loadSettings();
    setSettings(s);
    applyTheme(resolveTheme(s.theme));
    applyLayout(s.layout);
  }, []);

  // React to system color-scheme changes when in "system" mode.
  useEffect(() => {
    if (settings.theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => applyTheme(resolveTheme("system"));
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, [settings.theme]);

  // Fetch whenever the focused month or the calendar source changes
  // (skip the first run if SSR data already covers the default calendar).
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current && initial && calendarOverride === undefined) {
      firstRun.current = false;
      return;
    }
    firstRun.current = false;
    fetchFull(cursor.year, cursor.month, calendarOverride);
  }, [cursor, calendarOverride, fetchFull, initial]);

  // Near-real-time polling via ctag change detection.
  const refreshMs = settings.refreshSeconds * 1000;
  useEffect(() => {
    if (refreshMs <= 0) return;
    const id = setInterval(() => {
      if (document.visibilityState === "hidden") return;
      poll(cursor.year, cursor.month, ctag, calendarOverride);
    }, refreshMs);
    const onVis = () => {
      if (document.visibilityState === "visible")
        poll(cursor.year, cursor.month, ctag, calendarOverride);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [cursor, ctag, poll, calendarOverride, refreshMs]);

  const prevMonth = () =>
    setCursor((c) => {
      const r = addMonths(c.year, c.month, -1);
      return { year: r.y, month: r.m };
    });
  const nextMonth = () =>
    setCursor((c) => {
      const r = addMonths(c.year, c.month, 1);
      return { year: r.y, month: r.m };
    });
  const goToday = () => setCursor({ year: today.y, month: today.m - 1 });

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelected(null);
        setSettingsOpen(false);
        return;
      }
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT"))
        return;
      if (e.key === "ArrowLeft") prevMonth();
      else if (e.key === "ArrowRight") nextMonth();
      else if (e.key.toLowerCase() === "t") goToday();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateSettings = (next: Settings) => {
    setSettings(next);
    saveSettings(next);
    applyTheme(resolveTheme(next.theme));
    applyLayout(next.layout);
  };

  const isCurrentMonth = cursor.year === today.y && cursor.month === today.m - 1;
  const selectedEvent = selected
    ? events.find((e) => e.uid === selected.uid) ?? selected
    : null;

  const brand = snap?.calendar.color ?? "#9750A4";
  const brandInk = readableText(brand);
  const eventCount = events.length;
  const liveText = status === "live" ? "Na żywo" : "Błąd";
  const periodLabel = formatMonthYear({ y: cursor.year, m: cursor.month + 1, d: 1 });

  return (
    <div
      className="app"
      style={{ ["--brand"]: brand, ["--brand-ink"]: brandInk } as React.CSSProperties}
    >
      <header className="header">
        <div className="h-left">
          <span className="brand-dot" />
          <div className="brand-title">
            <h1>{snap?.calendar.displayName ?? "Kalendarz"}</h1>
            <span className="sub">
              {snap?.calendar.ownerDisplayName ? `${snap.calendar.ownerDisplayName} · ` : ""}
              Jarosław Chajneta 2026
            </span>
          </div>
        </div>

        <div className="h-nav">
          <button className="arrow" onClick={prevMonth} title="Poprzedni miesiąc (←)" aria-label="Poprzedni miesiąc">
            ‹
          </button>
          <div className="period">{periodLabel}</div>
          <button className="arrow" onClick={nextMonth} title="Następny miesiąc (→)" aria-label="Następny miesiąc">
            ›
          </button>
          <button className="ghost" onClick={goToday} disabled={isCurrentMonth} title="Dzisiaj (T)">
            Dzisiaj
          </button>
        </div>

        <div className="h-right">
          <span className={"live " + status} title={liveText}>
            <span className="pulse" />
            {liveText}
          </span>
          {updatedAt > 0 && (
            <span className="updated" suppressHydrationWarning>
              {new Date(updatedAt).toLocaleTimeString("pl-PL")}
            </span>
          )}
          <button
            className="ghost"
            onClick={() => fetchFull(cursor.year, cursor.month, calendarOverride)}
            disabled={refreshing}
            title="Odśwież"
          >
            {refreshing ? "…" : "Odśwież"}
          </button>
          <button
            className="icon-btn"
            onClick={() => setSettingsOpen(true)}
            title="Ustawienia"
            aria-label="Ustawienia"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </button>
        </div>
      </header>

      <main className="main">
        <div className="cal-hint">
          <span>
            {eventCount} {plural(eventCount, "wydarzenie", "wydarzenia", "wydarzeń")} w widocznym zakresie
            {errorMsg && <span className="err-msg"> · {errorMsg}</span>}
          </span>
          <span className="kbd-hint">Nawigacja: ← → · Dzisiaj: T · Szczegóły: kliknij wydarzenie</span>
        </div>

        {status === "error" && !snap ? (
          <div className="error-pane">
            <span>Nie udało się pobrać kalendarza. Sprawdź połączenie i kliknij „Odśwież”.</span>
            {errorMsg && <span className="err-detail">{errorMsg}</span>}
          </div>
        ) : (
          <MonthView layout={layout} onSelect={setSelected} />
        )}
      </main>

      {selectedEvent && <EventModal event={selectedEvent} onClose={() => setSelected(null)} />}

      <SettingsPanel
        open={settingsOpen}
        settings={settings}
        presets={presets}
        onClose={() => setSettingsOpen(false)}
        onChange={updateSettings}
      />
    </div>
  );
}
