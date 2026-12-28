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
            className="border-line bg-surface/80 flex items-center justify-between gap-3 rounded-none border p-2.5"
          >
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="bg-subtle h-11 w-11 shrink-0 animate-pulse" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="bg-subtle h-3.5 w-2/5 animate-pulse" />
                <div className="bg-line-soft h-3 w-1/4 animate-pulse" />
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
              <div className="space-y-1.5 text-right">
                <div className="bg-subtle ml-auto h-3 w-16 animate-pulse" />
                <div className="bg-line-soft ml-auto h-2.5 w-20 animate-pulse" />
              </div>
              <div className="bg-subtle h-8 w-8 animate-pulse" />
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
        className="border-danger bg-danger-soft text-danger border px-4 py-3 font-mono text-[13px]"
      >
        {describeError(list.error)}
      </div>
    );
  }

  if (list.items.length === 0) {
    return (
      <div className="border-line bg-surface/60 border-2 border-dashed px-5 py-8 text-center">
        <p className="text-ink font-display text-sm font-bold tracking-wider uppercase">
          Nothing here yet
        </p>
        <p className="text-muted mt-1 font-mono text-[13px]">
          Follow people to see what they are listening to.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <ul className="space-y-2">
        {list.items.map((item) => (
          <li
            key={item.id}
            className="group/row border-line bg-surface/80 hover:border-magenta hover:bg-subtle flex items-center justify-between gap-3.5 border-2 p-2.5 transition-all duration-150"
          >
            <div className="flex min-w-0 flex-1 items-center gap-3.5">
              <div className="border-line relative shrink-0 overflow-hidden border">
                <Cover url={item.cover_url} alt={item.title} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-ink font-display truncate text-xs font-bold tracking-[0.03em] uppercase">
                  {item.title}
                </p>
                <p className="text-muted mt-0.5 truncate font-mono text-[13px]">{item.artist}</p>
              </div>
            </div>

            <a
              href={`/u/${item.username}`}
              className="group/user hover:bg-subtle focus-visible:ring-accent/50 flex shrink-0 items-center gap-2.5 px-2 py-1 transition-colors focus:outline-none focus-visible:ring-2"
            >
              <span className="text-right">
                <span className="text-ink-2 group-hover/user:text-accent block font-mono text-[13px] font-bold transition-colors">
                  @{item.username}
                </span>
                <span className="text-muted mt-0.5 block font-mono text-[13px] tabular-nums">
                  {formatDateTime(item.played_at)}
                </span>
              </span>

              <span className="relative flex h-8 w-8 shrink-0 items-center justify-center">
                {item.avatar_url ? (
                  <img
                    src={item.avatar_url}
                    alt=""
                    loading="lazy"
                    className="border-line group-hover/user:border-magenta h-8 w-8 border object-cover transition-colors"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="border-line bg-subtle text-ink font-display flex h-8 w-8 items-center justify-center border text-[14px] font-bold uppercase"
                  >
                    {item.username.slice(0, 1)}
                  </span>
                )}
                <span
                  aria-hidden="true"
                  className="border-surface bg-accent pointer-events-none absolute -right-0.5 -bottom-0.5 h-2 w-2 border"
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
