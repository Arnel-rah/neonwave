import { useEffect, useState } from "react";

import type { NowPlaying, Period, Profile, Stats } from "../types/profile";
import { Cover } from "./Cover";
import { describeError, formatMinutes } from "./format";
import { RecentList } from "./RecentList";
import { useApi } from "./useApi";

const PERIODS: { id: Period; label: string }[] = [
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
  { id: "year", label: "Year" },
  { id: "all", label: "All time" },
];

const NOW_PLAYING_REFRESH_MS = 15_000;

function NowPlayingCard({ username }: { username: string }) {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setTick((value) => value + 1), NOW_PLAYING_REFRESH_MS);
    return () => window.clearInterval(id);
  }, []);

  const { data } = useApi<NowPlaying>(`/users/${username}/nowplaying`, tick);
  if (!data) return null;

  return (
    <section
      aria-label="Now playing"
      className="flex items-center gap-4 rounded-2xl bg-[#1c192b] p-4 shadow-[0_24px_48px_-16px_rgba(7,6,14,0.9)]"
    >
      <Cover url={data.cover_url} alt={data.title} className="h-16 w-16" />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 font-mono text-[11px] tracking-[0.18em] text-[#38bdf8] uppercase">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#38bdf8] shadow-[0_0_8px_#38bdf8]" />
          Listening now
        </p>
        <p className="mt-1 truncate text-[17px] font-bold text-slate-100">{data.title}</p>
        <p className="truncate text-sm text-slate-400">{data.artist}</p>
      </div>
    </section>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-[#1c192b] p-4">
      <p className="text-xs text-slate-400">{label}</p>
      <p className="mt-1 text-2xl font-bold text-slate-100 tabular-nums">{value}</p>
    </div>
  );
}

function StatsPanel({ username }: { username: string }) {
  const [period, setPeriod] = useState<Period>("week");
  const { data, error, loading } = useApi<Stats>(`/users/${username}/stats?period=${period}`);

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[17px] font-bold text-slate-100">Statistics</h2>
        <div
          role="tablist"
          aria-label="Period"
          className="flex gap-1 rounded-full bg-[#1c192b] p-1"
        >
          {PERIODS.map((option) => {
            const active = option.id === period;
            return (
              <button
                key={option.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setPeriod(option.id)}
                className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  active ? "bg-[#38bdf8] text-[#07131f]" : "text-slate-400 hover:text-slate-100"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {loading && (
        <div aria-hidden="true" className="h-32 animate-pulse rounded-2xl bg-[#1c192b]" />
      )}
      {error && <p className="text-sm text-slate-400">{describeError(error)}</p>}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-4">
            <StatCard label="Listens" value={String(data.scrobbles)} />
            <StatCard label="Time listened" value={formatMinutes(data.minutes)} />
          </div>

          {data.scrobbles === 0 ? (
            <p className="text-sm text-slate-400">No listens in this period.</p>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2">
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-200">Top artists</h3>
                <ol className="space-y-1">
                  {data.top_artists.map((entry, index) => (
                    <li key={entry.artist} className="flex items-center gap-3 text-sm">
                      <span className="w-5 font-mono text-xs text-slate-600 tabular-nums">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-slate-100">{entry.artist}</span>
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {entry.plays}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-200">Top tracks</h3>
                <ol className="space-y-1">
                  {data.top_tracks.map((entry, index) => (
                    <li
                      key={`${entry.title}-${entry.artist}`}
                      className="flex items-center gap-3 text-sm"
                    >
                      <span className="w-5 font-mono text-xs text-slate-600 tabular-nums">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-slate-100">{entry.title}</span>
                        <span className="block truncate text-xs text-slate-400">
                          {entry.artist}
                        </span>
                      </span>
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {entry.plays}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export function ProfilePage({ username }: { username: string }) {
  const profile = useApi<Profile>(`/users/${username}`);
  const title = profile.data ? (profile.data.display_name ?? profile.data.username) : null;

  useEffect(() => {
    document.title = title ? `${title} · Auralus` : "Auralus";
  }, [title]);

  return (
    <div className="h-screen w-screen overflow-y-auto bg-[#12101c] font-sans text-slate-100">
      <div className="mx-auto max-w-3xl space-y-8 px-6 py-8">
        <a
          href="/"
          className="inline-block text-sm text-slate-400 transition-colors hover:text-[#38bdf8]"
        >
          ← Back to the player
        </a>

        {profile.loading && (
          <div aria-hidden="true" className="h-24 animate-pulse rounded-2xl bg-[#1c192b]" />
        )}

        {profile.error && (
          <p role="alert" className="text-slate-300">
            {describeError(profile.error)}
          </p>
        )}

        {profile.data && (
          <>
            <header className="flex items-center gap-5">
              {profile.data.avatar_url ? (
                <img
                  src={profile.data.avatar_url}
                  alt={title ?? profile.data.username}
                  className="h-20 w-20 rounded-full object-cover"
                />
              ) : (
                <div aria-hidden="true" className="h-20 w-20 rounded-full bg-[#1c192b]" />
              )}
              <div className="min-w-0">
                <h1 className="truncate text-2xl font-bold">{title}</h1>
                <p className="font-mono text-sm text-slate-400">@{profile.data.username}</p>
              </div>
            </header>

            <NowPlayingCard username={profile.data.username} />
            <StatsPanel username={profile.data.username} />

            <section className="space-y-3">
              <h2 className="text-[17px] font-bold text-slate-100">Recent listens</h2>
              <RecentList username={profile.data.username} />
            </section>
          </>
        )}
      </div>
    </div>
  );
}
