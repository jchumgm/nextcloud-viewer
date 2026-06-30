"use client";

import type { CalendarEvent } from "@/lib/types";
import { formatRange, weekdayLong } from "@/lib/dates";
import { formatDurationMs, statusLabel } from "@/lib/format";
import { colorForEvent } from "@/lib/colors";

export default function EventModal({
  event,
  onClose,
}: {
  event: CalendarEvent;
  onClose: () => void;
}) {
  const accent = colorForEvent(event.organizerCn || event.summary);
  const dur =
    Date.UTC(
      event.endParts.y, event.endParts.m - 1, event.endParts.d,
      event.endParts.h, event.endParts.mi
    ) -
    Date.UTC(
      event.startParts.y, event.startParts.m - 1, event.startParts.d,
      event.startParts.h, event.startParts.mi
    );
  const st = statusLabel(event.status);

  return (
    <div className="overlay" onClick={onClose}>
      <div
        className="modal"
        style={{ ["--accent"]: accent } as React.CSSProperties}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div className="strip" />
          <button className="close" onClick={onClose} aria-label="Zamknij">
            ×
          </button>
          <h2>{event.summary}</h2>
          <div className="badges">
            <span className="badge">{event.allDay ? "Cały dzień" : "Wydarzenie"}</span>
            <span className={st.cls}>{st.label}</span>
          </div>
        </div>
        <div className="modal-body">
          <div className="field">
            <div className="k">Termin</div>
            <div className="v">
              <strong style={{ textTransform: "capitalize" }}>{weekdayLong(event.startParts)}</strong>
              <br />
              {formatRange(event.startParts, event.endParts, event.allDay)}
            </div>
          </div>
          <div className="field">
            <div className="k">Czas trwania</div>
            <div className="v">{formatDurationMs(dur)}</div>
          </div>
          {event.organizerCn && (
            <div className="field">
              <div className="k">Organizator</div>
              <div className="v">
                {event.organizerCn}
                {event.organizerEmail ? ` (${event.organizerEmail})` : ""}
              </div>
            </div>
          )}
          {event.location && (
            <div className="field">
              <div className="k">Miejsce</div>
              <div className="v">{event.location}</div>
            </div>
          )}
          {event.description && (
            <div className="field">
              <div className="k">Opis</div>
              <div className="v">{event.description}</div>
            </div>
          )}
          {event.tzid && (
            <div className="field">
              <div className="k">Strefa</div>
              <div className="v">{event.tzid}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
