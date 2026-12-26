import type { FeedItem } from "../types/profile";
import { Cover } from "./Cover";
import { describeError, formatDateTime } from "./format";
import { LoadMore } from "./LoadMore";
import { usePaginated } from "./usePaginated";

export function FeedList() {
  const list = usePaginated<FeedItem>("/feed?limit=20");

  if (list.loading) {
    return (
      <div aria-hidden="true" className="space-y-2.5">
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            className="border-line-soft bg-surface flex items-center justify-between gap-3 rounded-xl border p-2.5"
          >
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="bg-subtle h-11 w-11 shrink-0 animate-pulse rounded-lg" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="bg-subtle h-3.5 w-2/5 animate-pulse rounded" />
                <div className="bg-line-soft h-3 w-1/4 animate-pulse rounded" />
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
              <div className="space-y-1.5 text-right">
                <div className="bg-subtle ml-auto h-3 w-16 animate-pulse rounded" />
                <div className="bg-line-soft ml-auto h-2.5 w-20 animate-pulse rounded" />
              </div>
              <div className="bg-subtle h-8 w-8 animate-pulse rounded-full" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (list.error) {
    return (
      <div
        role="alert"
        className="border-danger/20 bg-danger-soft text-danger rounded-lg border px-4 py-3 text-xs"
      >
        {describeError(list.error)}
      </div>
    );
  }

  if (list.items.length === 0) {
    return (
      <div className="border-line bg-surface rounded-xl border px-5 py-8 text-center">
        <p className="text-ink text-sm font-medium">Nothing here yet</p>
        <p className="text-muted mt-1 text-xs">Follow people to see what they are listening to.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <ul className="space-y-2">
        {list.items.map((item) => (
          <li
            key={item.id}
            className="group/row border-line-soft bg-surface hover:bg-page flex items-center justify-between gap-3.5 rounded-xl border p-2.5 transition-colors duration-150"
          >
            <div className="flex min-w-0 flex-1 items-center gap-3.5">
              <div className="relative shrink-0 overflow-hidden rounded-lg">
                <Cover url={item.cover_url} alt={item.title} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-ink truncate text-sm font-semibold tracking-tight">
                  {item.title}
                </p>
                <p className="text-muted mt-0.5 truncate text-xs">{item.artist}</p>
              </div>
            </div>

            <a
              href={`/u/${item.username}`}
              className="group/user hover:bg-subtle focus-visible:ring-accent/50 flex shrink-0 items-center gap-2.5 rounded-lg px-2 py-1 transition-colors focus:outline-none focus-visible:ring-2"
            >
              <span className="text-right">
                <span className="text-ink-2 group-hover/user:text-accent block text-xs font-medium transition-colors">
                  @{item.username}
                </span>
                <span className="text-muted mt-0.5 block text-[11px] tabular-nums">
                  {formatDateTime(item.played_at)}
                </span>
              </span>

              <span className="relative flex h-8 w-8 shrink-0 items-center justify-center">
                {item.avatar_url ? (
                  <img
                    src={item.avatar_url}
                    alt=""
                    loading="lazy"
                    className="border-line group-hover/user:border-accent h-8 w-8 rounded-full border object-cover transition-colors"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="border-line bg-subtle text-ink flex h-8 w-8 items-center justify-center rounded-full border text-[11px] font-semibold uppercase"
                  >
                    {item.username.slice(0, 1)}
                  </span>
                )}
                <span
                  aria-hidden="true"
                  className="border-surface bg-accent pointer-events-none absolute -right-0.5 -bottom-0.5 h-2 w-2 rounded-full border"
                />
              </span>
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
