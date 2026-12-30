import { LoadingSignal } from "../components/ui/LoadingSignal";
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
    return <LoadingSignal label="Loading listens" className="py-4" />;
  }

  if (list.error) {
    return (
      <div role="alert" className="text-danger font-mono text-[13px]">
        <p className="font-bold tracking-[0.18em] uppercase">History unavailable</p>
        <p className="text-ink-2 mt-1">{describeError(list.error)}</p>
      </div>
    );
  }

  if (list.items.length === 0) {
    return (
      <div className="py-6 text-center">
        <p className="text-ink font-display text-xs font-bold tracking-wide uppercase">
          No listens yet
        </p>
        <p className="text-muted mt-1 font-mono text-[13px]">
          Play a track to start building your scrobble timeline.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <ul className="space-y-1">
          {list.items.map((item) => {
            const pct = completionRatio(item.listened_s, item.duration_s);

            return (
              <li key={item.id} className="group relative flex items-center gap-4 py-3.5">
                <Cover
                  url={item.cover_url ?? resolveCover?.(item) ?? null}
                  alt={item.title}
                  className="h-14 w-14"
                />

                <div className="min-w-0 flex-1">
                  <p className="text-ink font-display truncate text-sm font-bold tracking-[0.03em] uppercase">
                    {item.title}
                  </p>
                  <p className="text-muted truncate font-mono text-[14px]">
                    {item.artist}
                    {item.album ? (
                      <>
                        <span className="text-faint mx-1.5">·</span>
                        <span>{item.album}</span>
                      </>
                    ) : null}
                  </p>
                </div>

                <div className="w-32 shrink-0 text-right font-mono text-[14px] tabular-nums">
                  <p className="text-ink-2">
                    {formatDuration(item.listened_s)}
                    <span className="text-faint"> / </span>
                    <span className="text-muted">{formatDuration(item.duration_s)}</span>
                  </p>
                  <div className="mt-1 flex items-center justify-end gap-2">
                    <div
                      aria-hidden="true"
                      className="bg-subtle h-1.5 w-12 overflow-hidden rounded-full"
                    >
                      <div className="bg-accent h-full rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="text-muted truncate text-[13px]">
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
