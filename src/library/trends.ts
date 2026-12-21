import type { TrendPeriod } from "../types/trends";

export const TRENDS_PERIOD_STORAGE_KEY = "auralus:trends-period";

const PERIODS: readonly TrendPeriod[] = ["week", "month", "year", "all"];

function isTrendPeriod(value: string | null): value is TrendPeriod {
  return PERIODS.includes(value as TrendPeriod);
}

export function readTrendsPeriod(
  storage: Pick<Storage, "getItem"> = window.localStorage,
): TrendPeriod {
  try {
    const value = storage.getItem(TRENDS_PERIOD_STORAGE_KEY);
    return isTrendPeriod(value) ? value : "week";
  } catch {
    return "week";
  }
}

export function saveTrendsPeriod(
  period: TrendPeriod,
  storage: Pick<Storage, "setItem"> = window.localStorage,
): void {
  try {
    storage.setItem(TRENDS_PERIOD_STORAGE_KEY, period);
  } catch {
    return;
  }
}

export function artistInitials(artist: string): string {
  const initials = artist
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  return initials || "?";
}
