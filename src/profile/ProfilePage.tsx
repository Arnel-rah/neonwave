import { useEffect, useState } from "react";

import { useAuth } from "../auth/AuthContext";
import { loginUrl } from "../lib/api";
import type { Period, Profile, Stats } from "../types/profile";
import { Cover } from "./Cover";
import { FollowButton } from "./FollowButton";
import { describeError, formatMinutes } from "./format";
import { PrivacyToggle } from "./PrivacyToggle";
import { RecentList } from "./RecentList";
import { useApi } from "./useApi";
import { useNowPlaying } from "./useNowPlaying";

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
      className="relative flex items-center gap-4 overflow-hidden rounded-2xl bg-[#1c192b] p-4 shadow-[0_20px_44px_-16px_rgba(7,6,14,0.92),inset_0_1px_rgba(255,255,255,0.06)]"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-3 left-0 w-1 rounded-r-full bg-[#38bdf8] shadow-[0_0_12px_#38bdf8]"
      />
      <Cover url={data.cover_url} alt={data.title} className="h-16 w-16 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 font-mono text-[11px] font-medium tracking-[0.18em] text-[#38bdf8] uppercase">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#38bdf8] shadow-[0_0_8px_#38bdf8]" />
          Listening now
        </p>
        <p className="mt-1 truncate text-[17px] font-bold tracking-tight text-slate-100">
          {data.title}
        </p>
        <p className="truncate text-sm text-slate-400">{data.artist}</p>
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
    <div className="rounded-2xl bg-[#1c192b]/90 p-4 shadow-[inset_0_1px_rgba(255,255,255,0.05),0_12px_28px_-16px_rgba(7,6,14,0.9)]">
      <p className="text-xs font-medium text-slate-400">{label}</p>
      <p
        className={`mt-1.5 font-mono text-2xl font-bold tracking-tight tabular-nums ${accentClasses}`}
      >
        {value}
      </p>
    </div>
  );
}

function StatsPanel({ username }: { username: string }) {
  const [period, setPeriod] = useState<Period>("week");
  const { data, error, loading } = useApi<Stats>(`/users/${username}/stats?period=${period}`);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[17px] font-bold tracking-tight text-slate-100">Statistics</h2>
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
                onClick={() => setPeriod(option.id)}
                className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition-all ${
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
          className="rounded-xl bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300 shadow-[inset_2px_0_0_#fb7185]"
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
            <div className="rounded-2xl bg-[#1c192b]/60 px-4 py-6 text-center text-sm text-slate-400">
              No listens in this period.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2.5 rounded-2xl bg-[#1c192b]/75 p-4 shadow-[inset_0_1px_rgba(255,255,255,0.04)]">
                <h3 className="text-xs font-semibold tracking-wider text-slate-300 uppercase">
                  Top artists
                </h3>
                <ol className="space-y-1.5">
                  {data.top_artists.map((entry, index) => (
                    <li
                      key={entry.artist}
                      className="flex items-center gap-3 rounded-xl px-2 py-1.5 text-sm transition-colors hover:bg-[#242038]/70"
                    >
                      <span
                        className={`w-5 font-mono text-xs font-semibold tabular-nums ${
                          index === 0 ? "text-[#38bdf8]" : "text-slate-500"
                        }`}
                      >
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-medium text-slate-100">
                        {entry.artist}
                      </span>
                      <span className="rounded-full bg-[#12101c]/80 px-2 py-0.5 font-mono text-xs text-slate-400 tabular-nums">
                        {entry.plays}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="space-y-2.5 rounded-2xl bg-[#1c192b]/75 p-4 shadow-[inset_0_1px_rgba(255,255,255,0.04)]">
                <h3 className="text-xs font-semibold tracking-wider text-slate-300 uppercase">
                  Top tracks
                </h3>
                <ol className="space-y-1.5">
                  {data.top_tracks.map((entry, index) => (
                    <li
                      key={`${entry.title}-${entry.artist}`}
                      className="flex items-center gap-3 rounded-xl px-2 py-1.5 text-sm transition-colors hover:bg-[#242038]/70"
                    >
                      <span
                        className={`w-5 font-mono text-xs font-semibold tabular-nums ${
                          index === 0 ? "text-[#e879f9]" : "text-slate-500"
                        }`}
                      >
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-slate-100">
                          {entry.title}
                        </span>
                        <span className="block truncate text-xs text-slate-400">
                          {entry.artist}
                        </span>
                      </span>
                      <span className="rounded-full bg-[#12101c]/80 px-2 py-0.5 font-mono text-xs text-slate-400 tabular-nums">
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
        href={loginUrl}
        className="rounded-xl bg-[#26223b] px-4 py-2 text-xs font-semibold text-[#38bdf8] shadow-[inset_0_1px_rgba(255,255,255,0.06)] transition-colors hover:bg-[#2f2a48]"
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
      <div className="mx-auto max-w-3xl space-y-7 px-6 py-8">
        <a
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-[#38bdf8]"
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
            className="rounded-xl bg-rose-500/10 px-4 py-3 text-sm text-rose-300 shadow-[inset_2px_0_0_#fb7185]"
          >
            {describeError(profile.error)}
          </p>
        )}

        {profile.data && (
          <>
            <header className="relative flex flex-wrap items-center gap-5 overflow-hidden rounded-2xl bg-[#1c192b]/90 p-5 shadow-[0_20px_48px_-16px_rgba(7,6,14,0.9),inset_0_1px_rgba(255,255,255,0.06)]">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-[#38bdf8]/65 via-[#e879f9]/65 to-transparent"
              />
              {profile.data.avatar_url ? (
                <img
                  src={profile.data.avatar_url}
                  alt={title ?? profile.data.username}
                  className="h-20 w-20 shrink-0 rounded-full object-cover ring-2 ring-[#38bdf8]/40"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-[#26223b] font-mono text-xl font-bold text-[#e879f9] uppercase ring-1 ring-white/10"
                >
                  {profile.data.username.slice(0, 1)}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h1 className="truncate text-2xl font-bold tracking-tight text-slate-100">
                  {title}
                </h1>
                <p className="font-mono text-sm text-[#38bdf8]/90">@{profile.data.username}</p>
                <p className="mt-1.5 flex items-center gap-2 text-xs text-slate-400">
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

            <NowPlayingCard username={profile.data.username} />
            <StatsPanel username={profile.data.username} />

            <section className="space-y-3">
              <h2 className="text-[17px] font-bold tracking-tight text-slate-100">
                Recent listens
              </h2>
              <RecentList username={profile.data.username} />
            </section>
          </>
        )}
      </div>
    </div>
  );
}
