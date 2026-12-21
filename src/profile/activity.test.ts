import { describe, expect, it } from "vitest";

import type { DailyActivity } from "../types/profile";
import {
  ACTIVITY_LEVEL_CLASSES,
  activityLevel,
  buildActivityCalendar,
  formatActivityDate,
} from "./activity";

describe("activityLevel", () => {
  it("maps empty counts to level 0", () => {
    expect(activityLevel(0, 10)).toBe(0);
  });

  it("scales counts into four intensity buckets", () => {
    expect(activityLevel(1, 8)).toBe(1);
    expect(activityLevel(2, 8)).toBe(1);
    expect(activityLevel(3, 8)).toBe(2);
    expect(activityLevel(6, 8)).toBe(3);
    expect(activityLevel(8, 8)).toBe(4);
  });

  it("exposes a color class for every level", () => {
    expect(Object.keys(ACTIVITY_LEVEL_CLASSES)).toHaveLength(5);
  });
});

describe("buildActivityCalendar", () => {
  const today = new Date("2026-12-21T12:00:00Z");

  it("builds a 365-day grid aligned on weeks", () => {
    const calendar = buildActivityCalendar([], today);
    const cells = calendar.weeks.flat().filter((cell) => cell !== null);

    expect(cells).toHaveLength(365);
    expect(cells[0]?.date).toBe("2025-12-22");
    expect(cells[cells.length - 1]?.date).toBe("2026-12-21");
    expect(calendar.weeks.every((week) => week.length === 7)).toBe(true);
    expect(calendar.totalScrobbles).toBe(0);
    expect(calendar.activeDays).toBe(0);
  });

  it("fills recorded daily counts and leaves missing days at zero", () => {
    const days: DailyActivity[] = [
      { date: "2026-12-20", scrobbles: 8, minutes: 30 },
      { date: "2026-12-18", scrobbles: 2, minutes: 7 },
      { date: "2024-01-01", scrobbles: 99, minutes: 300 },
    ];

    const calendar = buildActivityCalendar(days, today);
    const cells = calendar.weeks.flat().filter((cell) => cell !== null);
    const byDate = new Map(cells.map((cell) => [cell.date, cell]));

    expect(calendar.totalScrobbles).toBe(10);
    expect(calendar.activeDays).toBe(2);
    expect(byDate.get("2026-12-20")).toMatchObject({ scrobbles: 8, minutes: 30, level: 4 });
    expect(byDate.get("2026-12-18")).toMatchObject({ scrobbles: 2, minutes: 7, level: 1 });
    expect(byDate.get("2026-12-19")).toMatchObject({ scrobbles: 0, level: 0 });
  });
});

describe("formatActivityDate", () => {
  it("formats UTC dates for tooltips", () => {
    expect(formatActivityDate("2026-12-21")).toBe("Dec 21, 2026");
  });
});
