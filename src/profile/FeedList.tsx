import type { FeedItem } from "../types/profile";
import { Cover } from "./Cover";
import { describeError, formatDateTime } from "./format";
import { LoadMore } from "./LoadMore";
import { usePaginated } from "./usePaginated";

export function FeedList() {
  const list = usePaginated<FeedItem>("/feed?limit=20");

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
    return (
      <p className="text-sm text-slate-400">
        Nothing here yet. Follow people to see what they are listening to.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <ul className="space-y-1">
        {list.items.map((item) => (
          <li
            key={item.id}
            className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-[#1c192b]/60"
          >
            <Cover url={item.cover_url} alt={item.title} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-100">{item.title}</p>
              <p className="truncate text-xs text-slate-400">{item.artist}</p>
            </div>
            <a
              href={`/u/${item.username}`}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex shrink-0 items-center gap-2.5"
            >
              <span className="text-right">
                <span className="block text-xs font-medium text-slate-200 transition-colors group-hover:text-[#38bdf8]">
                  @{item.username}
                </span>
                <span className="block font-mono text-xs text-slate-500 tabular-nums">
                  {formatDateTime(item.played_at)}
                </span>
              </span>
              {item.avatar_url ? (
                <img
                  src={item.avatar_url}
                  alt=""
                  loading="lazy"
                  className="h-8 w-8 rounded-full object-cover"
                />
              ) : (
                <span aria-hidden="true" className="h-8 w-8 rounded-full bg-[#1c192b]" />
              )}
            </a>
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
