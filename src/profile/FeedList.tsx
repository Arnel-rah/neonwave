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
            className="flex items-center justify-between gap-3 rounded-2xl bg-[#1c192b]/75 p-2.5 shadow-[inset_0_1px_rgba(255,255,255,0.04)]"
          >
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="h-11 w-11 shrink-0 animate-pulse rounded-xl bg-[#26223b]" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-3.5 w-2/5 animate-pulse rounded bg-[#26223b]" />
                <div className="h-3 w-1/4 animate-pulse rounded bg-[#26223b]/70" />
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
              <div className="space-y-1.5 text-right">
                <div className="ml-auto h-3 w-16 animate-pulse rounded bg-[#26223b]" />
                <div className="ml-auto h-2.5 w-20 animate-pulse rounded bg-[#26223b]/70" />
              </div>
              <div className="h-8 w-8 animate-pulse rounded-full bg-[#26223b]" />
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
        className="rounded-2xl bg-[#1c192b]/80 px-4 py-3 text-xs text-rose-300 shadow-[inset_2px_0_0_#fb7185,inset_0_1px_rgba(255,255,255,0.04)]"
      >
        {describeError(list.error)}
      </div>
    );
  }

  if (list.items.length === 0) {
    return (
      <div className="rounded-2xl bg-[#1c192b]/65 px-5 py-8 text-center shadow-[inset_0_1px_rgba(255,255,255,0.04)]">
        <p className="text-sm font-medium text-slate-200">Nothing here yet</p>
        <p className="mt-1 text-xs text-slate-400">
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
            className="group/row flex items-center justify-between gap-3.5 rounded-2xl bg-[#1c192b]/70 p-2.5 shadow-[inset_0_1px_rgba(255,255,255,0.04),0_8px_20px_-14px_rgba(7,6,14,0.85)] transition-all duration-150 hover:bg-[#221e35] hover:shadow-[inset_0_1px_rgba(255,255,255,0.07),0_10px_24px_-12px_rgba(7,6,14,0.95)]"
          >
            <div className="flex min-w-0 flex-1 items-center gap-3.5">
              <div className="relative shrink-0 overflow-hidden rounded-xl shadow-[0_6px_16px_rgba(7,6,14,0.65)] transition-transform duration-200 group-hover/row:scale-[1.03]">
                <Cover url={item.cover_url} alt={item.title} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold tracking-tight text-slate-100 transition-colors group-hover/row:text-white">
                  {item.title}
                </p>
                <p className="mt-0.5 truncate text-xs text-slate-400">{item.artist}</p>
              </div>
            </div>

            <a
              href={`/u/${item.username}`}
              target="_blank"
              rel="noopener noreferrer"
              className="group/user flex shrink-0 items-center gap-2.5 rounded-xl px-2 py-1 transition-colors hover:bg-[#12101c]/65 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]/70"
            >
              <span className="text-right">
                <span className="block text-xs font-medium text-slate-200 transition-colors group-hover/user:text-[#38bdf8]">
                  @{item.username}
                </span>
                <span className="mt-0.5 block font-mono text-[11px] text-slate-500 tabular-nums">
                  {formatDateTime(item.played_at)}
                </span>
              </span>

              <span className="relative flex h-8 w-8 shrink-0 items-center justify-center">
                {item.avatar_url ? (
                  <img
                    src={item.avatar_url}
                    alt=""
                    loading="lazy"
                    className="h-8 w-8 rounded-full object-cover ring-1 ring-white/10 transition-all duration-150 group-hover/user:ring-[#38bdf8]/60"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-[#26223b] font-mono text-[11px] font-semibold text-[#e879f9] uppercase ring-1 ring-white/10"
                  >
                    {item.username.slice(0, 1)}
                  </span>
                )}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-0.5 -bottom-0.5 h-2 w-2 rounded-full bg-[#38bdf8] shadow-[0_0_8px_#38bdf8]"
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
