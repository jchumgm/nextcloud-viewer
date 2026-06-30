export type ThemeId = "system" | "light" | "dark" | "midnight";
export type ResolvedTheme = "light" | "dark" | "midnight";
export type LayoutId = "comfortable" | "compact" | "spacious";

export interface CalendarSource {
  id: string;
  label: string;
  base?: string;
  token?: string;
  publicPath?: string;
}

export interface CalendarOverride {
  base?: string;
  token?: string;
  publicPath?: string;
}

export interface Settings {
  version: number;
  theme: ThemeId;
  layout: LayoutId;
  refreshSeconds: number; // 0 = off
  calendarId: string; // preset id, or "custom"
  custom?: CalendarOverride;
}

export const DEFAULT_SETTINGS: Settings = {
  version: 1,
  theme: "system",
  layout: "comfortable",
  refreshSeconds: 60,
  calendarId: "default",
};

export const REFRESH_OPTIONS: { value: number; label: string }[] = [
  { value: 0, label: "Wyłączone" },
  { value: 15, label: "15 s" },
  { value: 30, label: "30 s" },
  { value: 60, label: "1 min" },
  { value: 120, label: "2 min" },
  { value: 300, label: "5 min" },
  { value: 600, label: "10 min" },
];

export const THEME_OPTIONS: { value: ThemeId; label: string; swatch: string }[] = [
  { value: "system", label: "System", swatch: "system" },
  { value: "light", label: "Jasny", swatch: "light" },
  { value: "dark", label: "Ciemny", swatch: "dark" },
  { value: "midnight", label: "Noc", swatch: "midnight" },
];

export const LAYOUT_OPTIONS: { value: LayoutId; label: string }[] = [
  { value: "comfortable", label: "Komfortowy" },
  { value: "compact", label: "Kompaktowy" },
  { value: "spacious", label: "Przestronny" },
];

const KEY = "ncv:settings:v1";

export function loadSettings(): Settings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(s: Settings): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore quota / private mode */
  }
}

export function resolveTheme(theme: ThemeId): ResolvedTheme {
  if (theme !== "system") return theme;
  if (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  ) {
    return "dark";
  }
  return "light";
}

export function applyTheme(resolved: ResolvedTheme): void {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-theme", resolved);
}

export function applyLayout(layout: LayoutId): void {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-layout", layout);
}

/** Build query-string params for a calendar override (empty for the default server calendar). */
export function calendarParams(over?: CalendarOverride): string {
  if (!over) return "";
  const p = new URLSearchParams();
  if (over.base) p.set("base", over.base);
  if (over.token) p.set("token", over.token);
  if (over.publicPath) p.set("publicPath", over.publicPath);
  const s = p.toString();
  return s ? "&" + s : "";
}
