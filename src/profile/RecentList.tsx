import { formatDuration } from "../utils/player";
import type { RecentItem } from "../types/profile";
import { Cover } from "./Cover";
import { describeError, formatDateTime } from "./format";
import { LoadMore } from "./LoadMore";
import { usePaginated } from "./usePaginated";

function completionRatio(listened: number, duration: number): number {
  if (!Number.isFinite(duration) || duration <= 0) return 0;
  return Math.min(100, Math.max(0, (listened / duration) * 100));
}

export function RecentList({
  username,
  resolveCover,
}: {
  username: string;
  resolveCover?: (item: RecentItem) => string | null;
}) {
  const list = usePaginated<RecentItem>(`/users/${username}/recent?limit=20`);

  if (list.loading) {
    return (
      <div
        aria-hidden="true"
        className="border-line bg-surface overflow-hidden rounded-xl border p-2"
      >
        <div className="space-y-1.5">
          {[0, 1, 2, 3].map((index) => (
            <div
              key={index}
              className="flex animate-pulse items-center gap-3 rounded-lg px-3 py-2.5"
            >
              <div className="bg-subtle h-11 w-11 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="bg-subtle h-3.5 w-2/5 rounded" />
                <div className="bg-line-soft h-3 w-1/4 rounded" />
              </div>
              <div className="space-y-1.5 text-right">
                <div className="bg-subtle ml-auto h-3 w-16 rounded" />
                <div className="bg-line-soft ml-auto h-2.5 w-20 rounded" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (list.error) {
    return (
      <div
        role="alert"
        className="border-danger/20 bg-danger-soft text-danger rounded-lg border px-4 py-3.5 text-sm"
      >
        <p className="text-[11px] font-semibold tracking-wider uppercase">History unavailable</p>
        <p className="text-ink-2 mt-1">{describeError(list.error)}</p>
      </div>
    );
  }

  if (list.items.length === 0) {
    return (
      <div className="border-line bg-surface rounded-xl border border-dashed px-5 py-8 text-center">
        <p className="text-ink text-xs font-semibold tracking-wide uppercase">No listens yet</p>
        <p className="text-muted mt-1 text-xs">
          Play a track to start building your scrobble timeline.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="border-line bg-surface overflow-hidden rounded-xl border">
        <ul className="divide-line-soft divide-y">
          {list.items.map((item) => {
            const pct = completionRatio(item.listened_s, item.duration_s);

            return (
              <li
                key={item.id}
                className="group hover:bg-page relative flex items-center gap-3.5 px-3.5 py-2.5 transition-colors"
              >
                <span
                  aria-hidden="true"
                  className="bg-accent/0 group-hover:bg-accent absolute inset-y-1.5 left-0 w-0.5 rounded-r transition-colors"
                />

                <div className="relative shrink-0 overflow-hidden rounded-lg">
                  <Cover url={item.cover_url ?? resolveCover?.(item) ?? null} alt={item.title} />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-ink truncate text-sm font-semibold">{item.title}</p>
                  <p className="text-muted truncate text-xs">
                    {item.artist}
                    {item.album ? (
                      <>
                        <span className="text-faint mx-1.5">·</span>
                        <span>{item.album}</span>
                      </>
                    ) : null}
                  </p>
                </div>

                <div className="w-28 shrink-0 text-right text-[11px] tabular-nums">
                  <p className="text-ink-2">
                    {formatDuration(item.listened_s)}
                    <span className="text-faint"> / </span>
                    <span className="text-muted">{formatDuration(item.duration_s)}</span>
                  </p>
                  <div className="mt-1 flex items-center justify-end gap-2">
                    <div
                      aria-hidden="true"
                      className="bg-subtle h-1 w-10 overflow-hidden rounded-full"
                    >
                      <div className="bg-accent h-full rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="text-muted truncate text-[10px]">
                      {formatDateTime(item.played_at)}
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="flex justify-center pt-1">
        <LoadMore
          hasMore={list.hasMore}
          loading={list.loadingMore}
          failed={list.moreFailed}
          onClick={() => void list.loadMore()}
        />
      </div>
    </div>
  );
}
