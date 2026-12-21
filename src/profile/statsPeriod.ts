import type { Period } from "../types/profile";

export const STATS_PERIOD_STORAGE_KEY = "auralus:stats-period";

const PERIODS: readonly Period[] = ["week", "month", "year", "all"];

function isPeriod(value: string | null): value is Period {
  return PERIODS.includes(value as Period);
}

export function readStatsPeriod(storage: Pick<Storage, "getItem"> = window.localStorage): Period {
  try {
    const value = storage.getItem(STATS_PERIOD_STORAGE_KEY);
    return isPeriod(value) ? value : "week";
  } catch {
    return "week";
  }
}

export function saveStatsPeriod(
  period: Period,
  storage: Pick<Storage, "setItem"> = window.localStorage,
): void {
  try {
    storage.setItem(STATS_PERIOD_STORAGE_KEY, period);
  } catch {
    return;
  }
}
