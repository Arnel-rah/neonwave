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
      <div className="border-line flex flex-wrap items-end justify-between gap-3 border-b pb-3">
        <div>
          <p className="text-accent font-mono text-[12px] font-bold tracking-[0.24em] uppercase">
            // Pulse history
          </p>
          <h2 className="text-ink font-display text-xl font-bold tracking-[0.05em] uppercase">
            Listening activity
          </h2>
          <p className="text-muted mt-1 font-mono text-[13px]">
            Daily scrobbles over the last 365 days.
          </p>
        </div>
        {data && (
          <span className="text-muted font-mono text-[12px] font-medium tracking-wide uppercase">
            {calendar.totalScrobbles} {calendar.totalScrobbles === 1 ? "listen" : "listens"} ·{" "}
            {calendar.activeDays} active {calendar.activeDays === 1 ? "day" : "days"}
          </span>
        )}
      </div>

      {loading && !data && (
        <div aria-hidden="true" className="border-line bg-subtle h-40 animate-pulse border-2" />
      )}

      {error && (
        <p
          role="alert"
          className="border-danger bg-danger-soft text-danger border px-4 py-3 font-mono text-xs"
        >
          {describeError(error)}
        </p>
      )}

      {data && (
        <div className="border-line bg-surface/80 border-2 p-5">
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
                        className={`h-2.5 w-2.5 ${ACTIVITY_LEVEL_CLASSES[cell.level]}`}
                      />
                    ) : (
                      <span
                        key={`spacer-${weekIndex}-${dayIndex}`}
                        aria-hidden="true"
                        className="h-2.5 w-2.5"
                      />
                    ),
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="text-muted mt-4 flex flex-wrap items-center justify-between gap-3 font-mono text-[12px] tracking-[0.14em] uppercase">
            <span>Last 365 days</span>
            <span className="flex items-center gap-1.5">
              <span>Less</span>
              {LEGEND_LEVELS.map((level) => (
                <span
                  key={level}
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 ${ACTIVITY_LEVEL_CLASSES[level]}`}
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
