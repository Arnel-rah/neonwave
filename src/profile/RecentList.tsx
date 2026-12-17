import { useState } from "react";

import { api } from "../lib/api";
import type { RecentItem, RecentPage } from "../types/profile";
import { formatDuration } from "../utils/player";
import { Cover } from "./Cover";
import { describeError, formatDateTime } from "./format";
import { useApi } from "./useApi";

const PAGE_SIZE = 20;

interface ExtraPages {
  base: string;
  items: RecentItem[];
  cursor: string | null;
}

export function RecentList({ username }: { username: string }) {
  const basePath = `/users/${username}/recent?limit=${PAGE_SIZE}`;
  const first = useApi<RecentPage>(basePath);
  const [extra, setExtra] = useState<ExtraPages | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreFailed, setMoreFailed] = useState(false);

  const activeExtra = extra !== null && extra.base === basePath ? extra : null;
  const items = [...(first.data?.items ?? []), ...(activeExtra?.items ?? [])];
  const cursor = activeExtra ? activeExtra.cursor : (first.data?.next_cursor ?? null);

  async function loadMore() {
    if (cursor === null || loadingMore) return;
    setLoadingMore(true);
    setMoreFailed(false);
    try {
      const page = await api<RecentPage>(`${basePath}&before=${encodeURIComponent(cursor)}`);
      setExtra((previous) => ({
        base: basePath,
        items: [
          ...(previous !== null && previous.base === basePath ? previous.items : []),
          ...page.items,
        ],
        cursor: page.next_cursor ?? null,
      }));
    } catch {
      setMoreFailed(true);
    } finally {
      setLoadingMore(false);
    }
  }

  if (first.loading) {
    return (
      <div aria-hidden="true" className="space-y-2">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="h-15 animate-pulse rounded-xl bg-[#1c192b]" />
        ))}
      </div>
    );
  }

  if (first.error) {
    return <p className="text-sm text-slate-400">{describeError(first.error)}</p>;
  }

  if (items.length === 0) {
    return <p className="text-sm text-slate-400">No listens yet. Play a track to get started.</p>;
  }

  return (
    <div className="space-y-3">
      <ul className="space-y-1">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-[#1c192b]/60"
          >
            <Cover url={item.cover_url} alt={item.title} />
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

      {moreFailed && (
        <p role="alert" className="text-sm text-red-400">
          Could not load more listens.
        </p>
      )}

      {cursor !== null && (
        <button
          type="button"
          onClick={() => void loadMore()}
          disabled={loadingMore}
          className="w-full cursor-pointer rounded-lg bg-[#1c192b] px-3 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-[#26223b] hover:text-[#38bdf8] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loadingMore ? "Loading…" : "Load more"}
        </button>
      )}
    </div>
  );
}
