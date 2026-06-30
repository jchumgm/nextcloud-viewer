export function plural(n: number, one: string, few: string, many: string): string {
  if (n === 1) return one;
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few;
  return many;
}

export function formatDurationMs(ms: number): string {
  const total = Math.max(0, Math.round(ms / 60000));
  const d = Math.floor(total / 1440);
  const h = Math.floor((total % 1440) / 60);
  const m = total % 60;
  const out: string[] = [];
  if (d > 0) out.push(`${d} ${plural(d, "dzień", "dni", "dni")}`);
  if (h > 0) out.push(`${h} ${plural(h, "godzina", "godziny", "godzin")}`);
  if (m > 0 && d === 0) out.push(`${m} ${plural(m, "minuta", "minuty", "minut")}`);
  return out.join(" ") || "0 minut";
}

export function statusLabel(status?: string): { label: string; cls: string } {
  switch ((status || "").toUpperCase()) {
    case "CONFIRMED":
      return { label: "Potwierdzony", cls: "badge" };
    case "TENTATIVE":
      return { label: "Wstępny", cls: "badge neutral" };
    case "CANCELLED":
      return { label: "Anulowany", cls: "badge neutral" };
    default:
      return { label: "Brak statusu", cls: "badge neutral" };
  }
}
