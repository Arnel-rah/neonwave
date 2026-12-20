import { formatDuration } from "../utils/player";
import type { RecentItem } from "../types/profile";
import { Cover } from "./Cover";
import { describeError, formatDateTime } from "./format";
import { LoadMore } from "./LoadMore";
import { usePaginated } from "./usePaginated";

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
      <div aria-hidden="true" className="space-y-2">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="h-15 animate-pulse rounded-xl bg-[#1c192b]" />
        ))}
      </div>
    );
  }

  if (list.error) {
    return <p className="text-sm text-slate-400">{describeError(list.error)}</p>;
  }

  if (list.items.length === 0) {
    return <p className="text-sm text-slate-400">No listens yet. Play a track to get started.</p>;
  }

  return (
    <div className="space-y-3">
      <ul className="space-y-1">
        {list.items.map((item) => (
          <li
            key={item.id}
            className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-[#1c192b]/60"
          >
            <Cover url={item.cover_url ?? resolveCover?.(item) ?? null} alt={item.title} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-100">{item.title}</p>
              <p className="truncate text-xs text-slate-400">
                {item.artist}
                {item.album ? ` · ${item.album}` : ""}
              </p>
            </div>
            <div className="shrink-0 text-right font-mono text-xs text-slate-500 tabular-nums">
              <p>
                {formatDuration(item.listened_s)} / {formatDuration(item.duration_s)}
              </p>
              <p>{formatDateTime(item.played_at)}</p>
            </div>
          </li>
        ))}
      </ul>

      <LoadMore
        hasMore={list.hasMore}
        loading={list.loadingMore}
        failed={list.moreFailed}
        onClick={() => void list.loadMore()}
      />
    </div>
  );
}
