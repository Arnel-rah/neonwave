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
          <h2 className="text-xl font-bold tracking-tight text-slate-100">Listening activity</h2>
          <p className="mt-1 text-sm text-slate-400">Daily scrobbles over the last 365 days.</p>
        </div>
        {data && (
          <span className="font-mono text-[11px] tracking-[0.14em] text-[#38bdf8]/80 uppercase">
            {calendar.totalScrobbles} {calendar.totalScrobbles === 1 ? "listen" : "listens"} ·{" "}
            {calendar.activeDays} active {calendar.activeDays === 1 ? "day" : "days"}
          </span>
        )}
      </div>

      {loading && !data && (
        <div aria-hidden="true" className="h-40 animate-pulse rounded-2xl bg-[#1c192b]" />
      )}

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-rose-500/10 px-4 py-3 text-sm text-rose-300 shadow-[inset_2px_0_0_#fb7185]"
        >
          {describeError(error)}
        </p>
      )}

      {data && (
        <div className="rounded-2xl bg-[#1c192b]/75 p-5 shadow-[inset_0_1px_rgba(255,255,255,0.04),0_12px_28px_-18px_rgba(7,6,14,0.9)]">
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

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 font-mono text-[10px] tracking-[0.12em] text-slate-500 uppercase">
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
