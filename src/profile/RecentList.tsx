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
        className="overflow-hidden rounded-2xl bg-[#161324]/80 p-2 ring-1 ring-white/[0.06]"
      >
        <div className="space-y-1.5">
          {[0, 1, 2, 3].map((index) => (
            <div
              key={index}
              className="flex animate-pulse items-center gap-3 rounded-xl px-3 py-2.5"
            >
              <div className="h-11 w-11 shrink-0 rounded-lg bg-white/[0.07]" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-3.5 w-2/5 rounded bg-white/[0.08]" />
                <div className="h-3 w-1/4 rounded bg-white/[0.05]" />
              </div>
              <div className="space-y-1.5 text-right">
                <div className="ml-auto h-3 w-16 rounded bg-white/[0.07]" />
                <div className="ml-auto h-2.5 w-20 rounded bg-white/[0.05]" />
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
        className="rounded-2xl border border-rose-400/20 bg-rose-500/[0.06] px-4 py-3.5 text-sm text-rose-200"
      >
        <p className="font-mono text-[11px] tracking-wider text-rose-300/80 uppercase">
          History unavailable
        </p>
        <p className="mt-1 text-slate-300">{describeError(list.error)}</p>
      </div>
    );
  }

  if (list.items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/10 bg-[#161324]/50 px-5 py-8 text-center">
        <p className="font-mono text-xs tracking-wide text-slate-300 uppercase">No listens yet</p>
        <p className="mt-1 text-xs text-slate-500">
          Play a track to start building your scrobble timeline.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-2xl bg-[#161324]/80 ring-1 ring-white/[0.06]">
        <ul className="divide-y divide-white/[0.05]">
          {list.items.map((item) => {
            const pct = completionRatio(item.listened_s, item.duration_s);

            return (
              <li
                key={item.id}
                className="group relative flex items-center gap-3.5 px-3.5 py-2.5 transition-colors hover:bg-[#211c36]/80"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-y-1.5 left-0 w-0.5 rounded-r bg-sky-400/0 transition-colors group-hover:bg-sky-400/75"
                />

                <div className="relative shrink-0 overflow-hidden rounded-lg ring-1 ring-white/10">
                  <Cover url={item.cover_url ?? resolveCover?.(item) ?? null} alt={item.title} />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-100 transition-colors group-hover:text-white">
                    {item.title}
                  </p>
                  <p className="truncate text-xs text-slate-400">
                    {item.artist}
                    {item.album ? (
                      <>
                        <span className="mx-1.5 text-slate-600">·</span>
                        <span className="text-slate-500">{item.album}</span>
                      </>
                    ) : null}
                  </p>
                </div>

                <div className="w-28 shrink-0 text-right font-mono text-[11px] tabular-nums">
                  <p className="text-slate-300">
                    {formatDuration(item.listened_s)}
                    <span className="text-slate-600"> / </span>
                    <span className="text-slate-500">{formatDuration(item.duration_s)}</span>
                  </p>
                  <div className="mt-1 flex items-center justify-end gap-2">
                    <div
                      aria-hidden="true"
                      className="h-1 w-10 overflow-hidden rounded-full bg-white/[0.08]"
                    >
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-sky-400/80 to-fuchsia-400/80"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="truncate text-[10px] text-slate-500">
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
