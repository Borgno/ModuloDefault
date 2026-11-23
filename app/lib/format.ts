const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
const number = new Intl.NumberFormat("pt-BR");

export function formatDateTime(iso: string | null | undefined, fallback = "Nunca") {
  return iso ? dateTime.format(new Date(iso)) : fallback;
}

const relative = new Intl.RelativeTimeFormat("pt-BR", { style: "short" });
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["week", 7 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
];

// Tempo curto até agora: "há 2 h", "há 3 dias", "agora". Sem data, o fallback.
export function formatTimeAgo(iso: string | null | undefined, fallback = "Nunca") {
  if (!iso) return fallback;
  const seconds = Math.round((new Date(iso).getTime() - Date.now()) / 1000);
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return relative.format(Math.trunc(seconds / size), unit);
  }
  return "agora";
}

export function formatNumber(value: number) {
  return number.format(value);
}
