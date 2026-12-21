import type { DailyActivity } from "../types/profile";

export type ActivityLevel = 0 | 1 | 2 | 3 | 4;

export interface ActivityCell {
  date: string;
  scrobbles: number;
  minutes: number;
  level: ActivityLevel;
}

export interface ActivityCalendar {
  weeks: (ActivityCell | null)[][];
  totalScrobbles: number;
  activeDays: number;
  maxScrobbles: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const HEATMAP_DAYS = 365;

export const ACTIVITY_LEVEL_CLASSES: Record<ActivityLevel, string> = {
  0: "bg-[#1c192b]",
  1: "bg-[#0c4a6e]",
  2: "bg-[#0369a1]",
  3: "bg-[#0ea5e9]",
  4: "bg-[#38bdf8] shadow-[0_0_6px_rgba(56,189,248,0.55)]",
};

function toUtcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function activityLevel(count: number, max: number): ActivityLevel {
  if (count <= 0) return 0;
  const step = Math.max(1, Math.ceil(Math.max(1, max) / 4));
  return Math.min(4, Math.ceil(count / step)) as ActivityLevel;
}

export function buildActivityCalendar(
  days: DailyActivity[],
  today: Date = new Date(),
): ActivityCalendar {
  const byDate = new Map(days.map((day) => [day.date, day]));
  const end = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  const start = new Date(end.getTime() - (HEATMAP_DAYS - 1) * DAY_MS);
  const offset = (start.getUTCDay() + 6) % 7;
  const weekCount = Math.ceil((offset + HEATMAP_DAYS) / 7);
  const slots: ({ date: string; scrobbles: number; minutes: number } | null)[] = Array.from(
    { length: weekCount * 7 },
    () => null,
  );

  let totalScrobbles = 0;
  let activeDays = 0;
  let maxScrobbles = 0;

  for (let index = 0; index < HEATMAP_DAYS; index += 1) {
    const date = new Date(start.getTime() + index * DAY_MS);
    const key = toUtcDateKey(date);
    const entry = byDate.get(key);
    const scrobbles = entry?.scrobbles ?? 0;
    const minutes = entry?.minutes ?? 0;
    totalScrobbles += scrobbles;
    maxScrobbles = Math.max(maxScrobbles, scrobbles);
    if (scrobbles > 0) activeDays += 1;
    slots[offset + index] = { date: key, scrobbles, minutes };
  }

  const weeks = Array.from({ length: weekCount }, (_, weekIndex) =>
    slots.slice(weekIndex * 7, weekIndex * 7 + 7).map((cell) =>
      cell === null
        ? null
        : {
            ...cell,
            level: activityLevel(cell.scrobbles, maxScrobbles),
          },
    ),
  );

  return { weeks, totalScrobbles, activeDays, maxScrobbles };
}

export function formatActivityDate(date: string): string {
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );
}
