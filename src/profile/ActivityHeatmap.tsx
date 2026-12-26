import { useMemo } from "react";

import type { Activity } from "../types/profile";
import {
  ACTIVITY_LEVEL_CLASSES,
  buildActivityCalendar,
  formatActivityDate,
  type ActivityLevel,
} from "./activity";
import { describeError } from "./format";
import { useApi } from "./useApi";

const LEGEND_LEVELS: ActivityLevel[] = [0, 1, 2, 3, 4];

export function ActivityHeatmap({ username }: { username: string }) {
  const { data, error, loading } = useApi<Activity>(`/users/${username}/activity`);
  const calendar = useMemo(() => buildActivityCalendar(data?.days ?? []), [data]);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-ink text-xl font-bold tracking-tight">Listening activity</h2>
          <p className="text-muted mt-1 text-sm">Daily scrobbles over the last 365 days.</p>
        </div>
        {data && (
          <span className="text-muted text-[11px] font-medium tracking-wide uppercase">
            {calendar.totalScrobbles} {calendar.totalScrobbles === 1 ? "listen" : "listens"} ·{" "}
            {calendar.activeDays} active {calendar.activeDays === 1 ? "day" : "days"}
          </span>
        )}
      </div>

      {loading && !data && (
        <div aria-hidden="true" className="bg-subtle h-40 animate-pulse rounded-xl" />
      )}

      {error && (
        <p
          role="alert"
          className="border-danger/20 bg-danger-soft text-danger rounded-lg border px-4 py-3 text-sm"
        >
          {describeError(error)}
        </p>
      )}

      {data && (
        <div className="border-line bg-surface rounded-xl border p-5">
          <div className="overflow-x-auto pb-1">
            <div
              role="img"
              aria-label={`Listening activity over the last 365 days: ${calendar.activeDays} active days and ${calendar.totalScrobbles} listens`}
              className="flex w-max gap-[3px]"
            >
              {calendar.weeks.map((week, weekIndex) => (
                <div key={weekIndex} className="flex flex-col gap-[3px]">
                  {week.map((cell, dayIndex) =>
                    cell ? (
                      <span
                        key={cell.date}
                        title={`${formatActivityDate(cell.date)} · ${cell.scrobbles} ${
                          cell.scrobbles === 1 ? "listen" : "listens"
                        }`}
                        className={`h-2.5 w-2.5 rounded-[2px] ${ACTIVITY_LEVEL_CLASSES[cell.level]}`}
                      />
                    ) : (
                      <span
                        key={`spacer-${weekIndex}-${dayIndex}`}
                        aria-hidden="true"
                        className="h-2.5 w-2.5 rounded-[2px]"
                      />
                    ),
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="text-muted mt-4 flex flex-wrap items-center justify-between gap-3 text-[10px] tracking-[0.12em] uppercase">
            <span>Last 365 days</span>
            <span className="flex items-center gap-1.5">
              <span>Less</span>
              {LEGEND_LEVELS.map((level) => (
                <span
                  key={level}
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 rounded-[2px] ${ACTIVITY_LEVEL_CLASSES[level]}`}
                />
              ))}
              <span>More</span>
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
