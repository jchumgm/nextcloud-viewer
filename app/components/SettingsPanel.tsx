"use client";

import { useState } from "react";
import type { CalendarSource, Settings } from "@/lib/settings";
import {
  DEFAULT_SETTINGS,
  LAYOUT_OPTIONS,
  REFRESH_OPTIONS,
  THEME_OPTIONS,
} from "@/lib/settings";

interface Props {
  open: boolean;
  settings: Settings;
  presets: CalendarSource[];
  onClose: () => void;
  onChange: (s: Settings) => void;
}

export default function SettingsPanel({
  open,
  settings,
  presets,
  onClose,
  onChange,
}: Props) {
  const isCustom = settings.calendarId === "custom";
  const [custom, setCustom] = useState({
    base: settings.custom?.base ?? "",
    token: settings.custom?.token ?? "",
    publicPath: settings.custom?.publicPath ?? "public-calendars",
  });

  const patch = (p: Partial<Settings>) => onChange({ ...settings, ...p });

  const onTheme = (theme: Settings["theme"]) => patch({ theme });
  const onLayout = (layout: Settings["layout"]) => patch({ layout });
  const onRefresh = (v: string) => patch({ refreshSeconds: Number(v) });
  const onCalendar = (id: string) => patch({ calendarId: id });

  const onCustomField = (k: keyof typeof custom, v: string) => {
    const next = { ...custom, [k]: v };
    setCustom(next);
    onChange({
      ...settings,
      calendarId: "custom",
      custom: next,
    });
  };

  const reset = () => onChange({ ...DEFAULT_SETTINGS });

  return (
    <>
      <div
        className={"settings-backdrop" + (open ? " open" : "")}
        onClick={onClose}
        aria-hidden={!open}
      />
      <aside
        className={"settings-panel" + (open ? " open" : "")}
        role="dialog"
        aria-modal="true"
        aria-label="Ustawienia"
        aria-hidden={!open}
      >
        <div className="sp-head">
          <div>
            <h2>Ustawienia</h2>
            <div className="sp-sub">Preferencje są zapisywane w przeglądarce</div>
          </div>
          <button className="close" onClick={onClose} aria-label="Zamknij ustawienia">
            ×
          </button>
        </div>

        <div className="sp-body">
          <section className="sp-section">
            <p className="label">Wygląd</p>
            <div className="seg-ctrl">
              {THEME_OPTIONS.map((t) => (
                <button
                  key={t.value}
                  className={settings.theme === t.value ? "active" : ""}
                  onClick={() => onTheme(t.value)}
                  title={t.label}
                >
                  <span className={"swatch " + t.swatch} />
                  {t.label}
                </button>
              ))}
            </div>
            <p className="hint">
              „System” podąża za ustawieniami systemu. „Noc” to głęboki, niebieski motyw.
            </p>
          </section>

          <section className="sp-section">
            <p className="label">Układ</p>
            <div className="seg-ctrl">
              {LAYOUT_OPTIONS.map((l) => (
                <button
                  key={l.value}
                  className={settings.layout === l.value ? "active" : ""}
                  onClick={() => onLayout(l.value)}
                >
                  {l.label}
                </button>
              ))}
            </div>
            <p className="hint">Gęstość komórek i wysokość pasów wydarzeń.</p>
          </section>

          <section className="sp-section">
            <p className="label">Odświeżanie</p>
            <div className="select-wrap">
              <select
                className="field-select"
                value={settings.refreshSeconds}
                onChange={(e) => onRefresh(e.target.value)}
              >
                {REFRESH_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <p className="hint">
              Sprawdza zmiany kalendarza w tle (ctag). „Wyłączone” = tylko ręcznie.
            </p>
          </section>

          <section className="sp-section">
            <p className="label">Kalendarz</p>
            <div className="select-wrap">
              <select
                className="field-select"
                value={settings.calendarId}
                onChange={(e) => onCalendar(e.target.value)}
              >
                {presets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
                <option value="custom">Własny kalendarz…</option>
              </select>
            </div>

            {isCustom && (
              <div className="inputs">
                <label>
                  <span className="lk">Adres serwera (base)</span>
                  <input
                    type="url"
                    placeholder="https://kalendarz.example.pl"
                    value={custom.base}
                    onChange={(e) => onCustomField("base", e.target.value)}
                  />
                </label>
                <label>
                  <span className="lk">Token udostępniania</span>
                  <input
                    type="text"
                    placeholder="np. HP3WC67jcYpp84os"
                    value={custom.token}
                    onChange={(e) => onCustomField("token", e.target.value)}
                  />
                </label>
                <label>
                  <span className="lk">Ścieżka publiczna</span>
                  <input
                    type="text"
                    placeholder="public-calendars"
                    value={custom.publicPath}
                    onChange={(e) => onCustomField("publicPath", e.target.value)}
                  />
                </label>
                <p className="hint">
                  Serwer musi być na liście dozwolonych hostów (NEXTCAL_ALLOWED_HOSTS).
                </p>
              </div>
            )}
          </section>
        </div>

        <div className="sp-foot">
          <button className="ghost" onClick={reset} title="Przywróć domyślne">
            Przywróć domyślne
          </button>
          <span className="persist">localStorage</span>
        </div>
      </aside>
    </>
  );
}
