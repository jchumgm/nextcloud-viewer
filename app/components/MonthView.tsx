"use client";

import type { CalendarEvent } from "@/lib/types";
import { WEEKDAYS_SHORT } from "@/lib/dates";
import { readableText } from "@/lib/colors";
import type { DayCell, Segment, WeekLayout } from "@/lib/grid";

const WD = WEEKDAYS_SHORT; // Mon-first

function cellClass(c: DayCell): string {
  return (
    "cell" +
    (c.inMonth ? "" : " out") +
    (c.isWeekend ? " we" : "") +
    (c.isToday ? " today" : "") +
    (c.isPast && !c.isToday ? " past" : "")
  );
}

function Seg({
  s,
  onSelect,
}: {
  s: Segment;
  onSelect: (e: CalendarEvent) => void;
}) {
  const cls = [
    "seg",
    s.isBlock ? "block" : "timed",
    s.isStart ? "r-left" : "",
    !s.continuesRight ? "r-right" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const span = s.endCol - s.startCol + 1;
  const ink = s.isBlock ? readableText(s.accent) : undefined;
  const style = {
    gridColumn: `${s.startCol + 1} / span ${span}`,
    gridRow: s.lane + 1,
    ["--accent"]: s.accent,
    ...(ink ? { ["--ink"]: ink } : {}),
  } as React.CSSProperties;

  return (
    <button
      type="button"
      className={cls}
      style={style}
      onClick={() => onSelect(s.event)}
      title={s.event.summary}
    >
      {!s.isBlock && s.timeLabel && <span className="seg-time">{s.timeLabel}</span>}
      <span className="seg-title">{s.event.summary}</span>
    </button>
  );
}

export default function MonthView({
  layout,
  onSelect,
}: {
  layout: WeekLayout[];
  onSelect: (e: CalendarEvent) => void;
}) {
  return (
    <div className="cal">
      <div className="wd-row">
        {WD.map((w, i) => (
          <div key={w} className={"wd" + (i >= 5 ? " we" : "")}>
            {w}
          </div>
        ))}
      </div>

      <div
        className="weeks"
        style={{ gridTemplateRows: `repeat(${layout.length}, minmax(0, 1fr))` }}
      >
        {layout.map((week, wi) => (
          <div className="week" key={wi}>
            <div className="cells">
              {week.cells.map((c, ci) => (
                <div className={cellClass(c)} key={ci}>
                  <span className="dnum">{c.dayNum}</span>
                </div>
              ))}
            </div>

            <div
              className="segs"
              style={{
                gridTemplateRows: `repeat(${Math.max(week.lanes, 0)}, var(--lane))`,
              }}
            >
              {week.segments.map((s) => (
                <Seg key={s.key} s={s} onSelect={onSelect} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
