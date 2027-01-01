import { useMemo } from "react";

import { LoadingSignal } from "../components/ui/LoadingSignal";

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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-ink font-sans text-xl font-semibold">Listening activity</h2>
        {data && (
          <span className="text-muted font-sans text-sm">
            {calendar.totalScrobbles} {calendar.totalScrobbles === 1 ? "listen" : "listens"} ·{" "}
            {calendar.activeDays} active {calendar.activeDays === 1 ? "day" : "days"}
          </span>
        )}
      </div>

      {loading && !data && <LoadingSignal label="Loading activity" className="py-4" />}

      {error && (
        <p role="alert" className="text-danger font-sans text-sm">
          {describeError(error)}
        </p>
      )}

      {data && (
        <div className="space-y-4 py-1">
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

          <div className="text-muted mt-4 flex items-center justify-end gap-1.5 font-sans text-xs">
            <span>Less</span>
            {LEGEND_LEVELS.map((level) => (
              <span
                key={level}
                aria-hidden="true"
                className={`h-2.5 w-2.5 ${ACTIVITY_LEVEL_CLASSES[level]}`}
              />
            ))}
            <span>More</span>
          </div>
        </div>
      )}
    </section>
  );
}
