import { useEffect, useState } from "react";
import { Globe, Play } from "lucide-react";

import { useAuth } from "../auth/AuthContext";
import type { PlaylistSummary } from "../types/library";
import type { Period, Profile, Stats } from "../types/profile";
import { ActivityHeatmap } from "./ActivityHeatmap";
import { Cover } from "./Cover";
import { FollowButton } from "./FollowButton";
import { InteropPanel } from "./InteropPanel";
import { describeError, formatMinutes } from "./format";
import { PrivacyToggle } from "./PrivacyToggle";
import { RecentList } from "./RecentList";
import { readStatsPeriod, saveStatsPeriod } from "./statsPeriod";
import { useApi } from "./useApi";
import { useNowPlaying } from "./useNowPlaying";
import { WrappedCard } from "./WrappedCard";
import { formatWrappedHour } from "./wrapped";

const PERIODS: { id: Period; label: string }[] = [
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
  { id: "year", label: "Year" },
  { id: "all", label: "All time" },
];

function NowPlayingCard({ username }: { username: string }) {
  const data = useNowPlaying(username);
  if (!data) return null;

  return (
    <section
      aria-label="Now playing"
      className="relative flex items-center gap-4 overflow-hidden rounded-2xl bg-[#1c192b] p-5 shadow-[0_20px_44px_-16px_rgba(7,6,14,0.92),inset_0_1px_rgba(255,255,255,0.06)]"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-3 left-0 w-1 rounded-r-full bg-[#38bdf8] shadow-[0_0_12px_#38bdf8]"
      />
      <Cover url={data.cover_url} alt={data.title} className="h-18 w-18 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 font-mono text-xs font-medium tracking-[0.18em] text-[#38bdf8] uppercase">
          <span className="h-2 w-2 animate-pulse rounded-full bg-[#38bdf8] shadow-[0_0_8px_#38bdf8]" />
          Listening now
        </p>
        <p className="mt-1 truncate text-xl font-bold tracking-tight text-slate-100">
          {data.title}
        </p>
        <p className="truncate text-[15px] text-slate-400">{data.artist}</p>
      </div>
    </section>
  );
}

function StatCard({
  label,
  value,
  accent = "cyan",
}: {
  label: string;
  value: string;
  accent?: "cyan" | "magenta";
}) {
  const accentClasses = accent === "magenta" ? "text-[#e879f9]" : "text-[#38bdf8]";

  return (
    <div className="rounded-2xl bg-[#1c192b]/90 p-5 shadow-[inset_0_1px_rgba(255,255,255,0.05),0_12px_28px_-16px_rgba(7,6,14,0.9)]">
      <p className="text-sm font-medium text-slate-400">{label}</p>
      <p
        className={`mt-1.5 font-mono text-3xl font-bold tracking-tight tabular-nums ${accentClasses}`}
      >
        {value}
      </p>
    </div>
  );
}

function StatsPanel({ username }: { username: string }) {
  const [period, setPeriod] = useState<Period>(readStatsPeriod);
  const { data, error, loading } = useApi<Stats>(`/users/${username}/stats?period=${period}`);
  const maxHourScrobbles = data ? Math.max(1, ...data.hours.map((entry) => entry.scrobbles)) : 1;

  function selectPeriod(next: Period) {
    setPeriod(next);
    saveStatsPeriod(next);
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold tracking-tight text-slate-100">Statistics</h2>
        <div
          role="tablist"
          aria-label="Period"
          className="flex gap-1 rounded-full bg-[#1c192b] p-1 shadow-[inset_0_1px_rgba(255,255,255,0.04)]"
        >
          {PERIODS.map((option) => {
            const active = option.id === period;
            return (
              <button
                key={option.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => selectPeriod(option.id)}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-sm font-medium transition-all ${
                  active
                    ? "bg-[#38bdf8] text-[#07131f] shadow-[0_0_14px_rgba(56,189,248,0.35)]"
                    : "text-slate-400 hover:text-slate-100"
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
      {error && (
        <p
          role="alert"
          className="rounded-xl bg-rose-500/10 px-4 py-3 text-sm text-rose-300 shadow-[inset_2px_0_0_#fb7185]"
        >
          {describeError(error)}
        </p>
      )}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-4">
            <StatCard label="Listens" value={String(data.scrobbles)} accent="cyan" />
            <StatCard label="Time listened" value={formatMinutes(data.minutes)} accent="magenta" />
          </div>

          {data.scrobbles === 0 ? (
            <div className="rounded-2xl bg-[#1c192b]/60 px-4 py-6 text-center text-[15px] text-slate-400">
              No listens in this period.
            </div>
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-3 rounded-2xl bg-[#1c192b]/75 p-5 shadow-[inset_0_1px_rgba(255,255,255,0.04)]">
                  <h3 className="text-sm font-semibold tracking-wider text-slate-300 uppercase">
                    Top artists
                  </h3>
                  <ol className="space-y-1.5">
                    {data.top_artists.map((entry, index) => (
                      <li
                        key={entry.artist}
                        className="flex items-center gap-3 rounded-xl px-2 py-2 text-[15px] transition-colors hover:bg-[#242038]/70"
                      >
                        <span
                          className={`w-6 font-mono text-sm font-semibold tabular-nums ${
                            index === 0 ? "text-[#38bdf8]" : "text-slate-500"
                          }`}
                        >
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span className="min-w-0 flex-1 truncate font-medium text-slate-100">
                          {entry.artist}
                        </span>
                        <span className="rounded-full bg-[#12101c]/80 px-2.5 py-0.5 font-mono text-sm text-slate-400 tabular-nums">
                          {entry.plays}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="space-y-3 rounded-2xl bg-[#1c192b]/75 p-5 shadow-[inset_0_1px_rgba(255,255,255,0.04)]">
                  <h3 className="text-sm font-semibold tracking-wider text-slate-300 uppercase">
                    Top tracks
                  </h3>
                  <ol className="space-y-1.5">
                    {data.top_tracks.map((entry, index) => (
                      <li
                        key={`${entry.title}-${entry.artist}`}
                        className="flex items-center gap-3 rounded-xl px-2 py-2 text-[15px] transition-colors hover:bg-[#242038]/70"
                      >
                        <span
                          className={`w-6 font-mono text-sm font-semibold tabular-nums ${
                            index === 0 ? "text-[#e879f9]" : "text-slate-500"
                          }`}
                        >
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium text-slate-100">
                            {entry.title}
                          </span>
                          <span className="block truncate text-sm text-slate-400">
                            {entry.artist}
                          </span>
                        </span>
                        <span className="rounded-full bg-[#12101c]/80 px-2.5 py-0.5 font-mono text-sm text-slate-400 tabular-nums">
                          {entry.plays}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="space-y-3 rounded-2xl bg-[#1c192b]/75 p-5 shadow-[inset_0_1px_rgba(255,255,255,0.04)]">
                  <h3 className="text-sm font-semibold tracking-wider text-slate-300 uppercase">
                    Top albums
                  </h3>
                  {data.top_albums.length === 0 ? (
                    <p className="px-2 py-2 text-sm text-slate-400">No album data.</p>
                  ) : (
                    <ol className="space-y-1.5">
                      {data.top_albums.map((entry, index) => (
                        <li
                          key={`${entry.album}-${entry.artist}`}
                          className="flex items-center gap-3 rounded-xl px-2 py-2 text-[15px] transition-colors hover:bg-[#242038]/70"
                        >
                          <span
                            className={`w-6 font-mono text-sm font-semibold tabular-nums ${
                              index === 0 ? "text-[#38bdf8]" : "text-slate-500"
                            }`}
                          >
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium text-slate-100">
                              {entry.album}
                            </span>
                            <span className="block truncate text-sm text-slate-400">
                              {entry.artist}
                            </span>
                          </span>
                          <span className="rounded-full bg-[#12101c]/80 px-2.5 py-0.5 font-mono text-sm text-slate-400 tabular-nums">
                            {entry.plays}
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </div>

              <div className="rounded-2xl bg-[#1c192b]/75 p-5 shadow-[inset_0_1px_rgba(255,255,255,0.04)]">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold tracking-wider text-slate-300 uppercase">
                    Listening clock
                  </h3>
                  <span className="font-mono text-[10px] tracking-[0.16em] text-slate-500 uppercase">
                    UTC
                  </span>
                </div>
                <div
                  role="img"
                  aria-label={`Listening by hour of day in UTC, peak at ${formatWrappedHour(
                    data.hours.reduce((best, entry) =>
                      entry.scrobbles > best.scrobbles ? entry : best,
                    ).hour,
                  )}`}
                  className="mt-4 flex h-28 items-end gap-1"
                >
                  {data.hours.map((entry) => {
                    const height =
                      entry.scrobbles === 0
                        ? 4
                        : Math.max(8, Math.round((entry.scrobbles / maxHourScrobbles) * 100));
                    return (
                      <div
                        key={entry.hour}
                        title={`${formatWrappedHour(entry.hour)} · ${entry.scrobbles} ${
                          entry.scrobbles === 1 ? "listen" : "listens"
                        }`}
                        className="flex h-full flex-1 items-end"
                      >
                        <span
                          style={{ height: `${height}%` }}
                          className={`block w-full rounded-t-[3px] ${
                            entry.scrobbles > 0
                              ? "bg-linear-to-t from-[#0369a1] to-[#38bdf8]"
                              : "bg-white/5"
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>
                <div
                  aria-hidden="true"
                  className="mt-1.5 flex justify-between font-mono text-[10px] text-slate-500"
                >
                  <span>00</span>
                  <span>06</span>
                  <span>12</span>
                  <span>18</span>
                  <span>23</span>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}

function PublicPlaylistsSection({ username, isMe }: { username: string; isMe: boolean }) {
  const { data, error, loading } = useApi<{ items: PlaylistSummary[] }>(
    `/users/${username}/playlists`,
  );

  if (error) return null;

  const playlists = data?.items ?? [];
  if (!loading && playlists.length === 0 && !isMe) return null;

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold tracking-tight text-slate-100">Public playlists</h2>
        {playlists.length > 0 && (
          <span className="font-mono text-[11px] tracking-[0.16em] text-[#38bdf8]/80 uppercase">
            {playlists.length} {playlists.length === 1 ? "playlist" : "playlists"}
          </span>
        )}
      </div>

      {loading ? (
        <div aria-hidden="true" className="grid gap-3 sm:grid-cols-2">
          {[0, 1].map((index) => (
            <div key={index} className="h-22 animate-pulse rounded-2xl bg-[#1c192b]" />
          ))}
        </div>
      ) : playlists.length === 0 ? (
        <p className="text-sm text-slate-400">No public playlists yet.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {playlists.map((playlist) => (
            <li key={playlist.id}>
              <a
                href={`/?playlist=${playlist.id}`}
                className="group flex h-full items-center gap-3.5 rounded-2xl bg-[#1c192b]/75 p-3 shadow-[inset_0_1px_rgba(255,255,255,0.04),0_10px_24px_-16px_rgba(7,6,14,0.9)] transition-all hover:-translate-y-px hover:bg-[#221e35] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]/70"
              >
                <Cover
                  url={playlist.cover_url}
                  alt={playlist.name}
                  className="h-16 w-16 rounded-xl"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold text-slate-100 transition-colors group-hover:text-white">
                    {playlist.name}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-slate-400">
                    {playlist.description || "No description"}
                  </p>
                  <p className="mt-1.5 flex items-center gap-1.5 font-mono text-[11px] text-slate-500">
                    <Globe className="h-3 w-3 text-[#38bdf8]/80" />
                    <span>
                      {playlist.track_count} {playlist.track_count === 1 ? "track" : "tracks"}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-[#38bdf8]/90">
                      <Play className="h-2.5 w-2.5 fill-current" />
                      Play in app
                    </span>
                  </p>
                </div>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ProfileAction({ profile, onChanged }: { profile: Profile; onChanged: () => void }) {
  const { status } = useAuth();

  if (profile.is_me) return <PrivacyToggle />;
  if (status === "authenticated") {
    return (
      <FollowButton
        username={profile.username}
        following={profile.is_following}
        onChanged={onChanged}
      />
    );
  }
  if (status === "anonymous") {
    return (
      <a
        href="/login"
        className="rounded-xl bg-[#26223b] px-4 py-2 text-sm font-semibold text-[#38bdf8] shadow-[inset_0_1px_rgba(255,255,255,0.06)] transition-colors hover:bg-[#2f2a48]"
      >
        Sign in to follow
      </a>
    );
  }
  return null;
}

export function ProfilePage({ username }: { username: string }) {
  const [profileVersion, setProfileVersion] = useState(0);
  const profile = useApi<Profile>(`/users/${username}`, profileVersion);
  const title = profile.data ? (profile.data.display_name ?? profile.data.username) : null;

  useEffect(() => {
    document.title = title ? `${title} · Auralus` : "Auralus";
  }, [title]);

  return (
    <div className="h-screen w-screen overflow-y-auto bg-[#12101c] font-sans text-slate-100">
      <div className="mx-auto max-w-4xl space-y-8 px-6 py-8">
        <a
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 transition-colors hover:text-[#38bdf8]"
        >
          <span>←</span>
          <span>Back to the player</span>
        </a>

        {profile.loading && (
          <div aria-hidden="true" className="h-28 animate-pulse rounded-2xl bg-[#1c192b]" />
        )}

        {profile.error && (
          <p
            role="alert"
            className="rounded-xl bg-rose-500/10 px-4 py-3 text-[15px] text-rose-300 shadow-[inset_2px_0_0_#fb7185]"
          >
            {describeError(profile.error)}
          </p>
        )}

        {profile.data && (
          <>
            <header className="relative flex flex-wrap items-center gap-5 overflow-hidden rounded-2xl bg-[#1c192b]/90 p-6 shadow-[0_20px_48px_-16px_rgba(7,6,14,0.9),inset_0_1px_rgba(255,255,255,0.06)]">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-[#38bdf8]/65 via-[#e879f9]/65 to-transparent"
              />
              {profile.data.avatar_url ? (
                <img
                  src={profile.data.avatar_url}
                  alt={title ?? profile.data.username}
                  className="h-22 w-22 shrink-0 rounded-full object-cover ring-2 ring-[#38bdf8]/40"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="flex h-22 w-22 shrink-0 items-center justify-center rounded-full bg-[#26223b] font-mono text-2xl font-bold text-[#e879f9] uppercase ring-1 ring-white/10"
                >
                  {profile.data.username.slice(0, 1)}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h1 className="truncate text-3xl font-bold tracking-tight text-slate-100">
                  {title}
                </h1>
                <p className="font-mono text-[15px] text-[#38bdf8]/90">@{profile.data.username}</p>
                <p className="mt-1.5 flex items-center gap-2 text-sm text-slate-400">
                  <span>
                    <strong className="font-semibold text-slate-100 tabular-nums">
                      {profile.data.followers}
                    </strong>{" "}
                    {profile.data.followers === 1 ? "follower" : "followers"}
                  </span>
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                  <span>
                    <strong className="font-semibold text-slate-100 tabular-nums">
                      {profile.data.following}
                    </strong>{" "}
                    following
                  </span>
                </p>
              </div>
              <ProfileAction
                profile={profile.data}
                onChanged={() => setProfileVersion((value) => value + 1)}
              />
            </header>

            {profile.data.is_me && <InteropPanel />}
            <NowPlayingCard username={profile.data.username} />
            <WrappedCard username={profile.data.username} />
            <StatsPanel username={profile.data.username} />
            <ActivityHeatmap username={profile.data.username} />
            <PublicPlaylistsSection username={profile.data.username} isMe={profile.data.is_me} />

            <section className="space-y-3">
              <h2 className="text-xl font-bold tracking-tight text-slate-100">Recent listens</h2>
              <RecentList username={profile.data.username} />
            </section>
          </>
        )}
      </div>
    </div>
  );
}
