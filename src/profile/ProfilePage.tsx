import { useEffect, useState, type ReactNode } from "react";
import { Globe, Play } from "lucide-react";

import { useAuth } from "../auth/AuthContext";
import { LoadingSignal } from "../components/ui/LoadingSignal";
import type { PlaylistSummary } from "../types/library";
import type { Period, Profile, Stats } from "../types/profile";
import { ActivityHeatmap } from "./ActivityHeatmap";
import { Cover } from "./Cover";
import { FollowButton } from "./FollowButton";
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
    <section aria-label="Now playing" className="flex items-center gap-4 py-1">
      <Cover url={data.cover_url} alt={data.title} className="h-16 w-16 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-accent flex items-center gap-2 font-mono text-[13px] font-bold tracking-[0.2em] uppercase">
          <span className="bg-accent h-2 w-2 animate-pulse rounded-full shadow-[0_0_8px_rgba(0,240,255,0.8)]" />
          Listening now
        </p>
        <p className="text-ink font-display mt-1 truncate text-lg font-bold tracking-tight uppercase">
          {data.title}
        </p>
        <p className="text-muted truncate font-mono text-xs">{data.artist}</p>
      </div>
    </section>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-muted font-mono text-[13px] font-bold tracking-[0.18em] uppercase">
        {label}
      </p>
      <p className="neon-cyan font-display mt-1 text-3xl font-black tracking-tight tabular-nums">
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
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-ink font-display text-xl font-bold tracking-[0.05em] uppercase">
          Statistics
        </h2>
        <div role="tablist" aria-label="Period" className="flex flex-wrap items-center gap-1">
          {PERIODS.map((option) => {
            const active = option.id === period;
            return (
              <button
                key={option.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => selectPeriod(option.id)}
                className={`cursor-pointer px-2 py-1 font-mono text-[13px] font-bold tracking-[0.1em] uppercase transition-colors ${
                  active ? "text-accent" : "text-muted hover:text-magenta"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {loading && <LoadingSignal label="Loading statistics" className="py-4" />}
      {error && (
        <p role="alert" className="text-danger font-mono text-[13px]">
          {describeError(error)}
        </p>
      )}

      {data && (
        <>
          <div className="flex flex-wrap gap-x-12 gap-y-5">
            <StatCard label="Listens" value={String(data.scrobbles)} />
            <StatCard label="Time listened" value={formatMinutes(data.minutes)} />
          </div>

          {data.scrobbles === 0 ? (
            <p className="text-muted py-4 font-mono text-[13px]">No listens in this period.</p>
          ) : (
            <>
              <div className="grid gap-8 md:grid-cols-3">
                <div className="min-w-0 space-y-2">
                  <h3 className="text-magenta font-mono text-[13px] font-bold tracking-[0.2em] uppercase">
                    Top artists
                  </h3>
                  <ol className="space-y-1">
                    {data.top_artists.map((entry, index) => (
                      <li
                        key={entry.artist}
                        className="flex items-center gap-3 py-1.5 font-mono text-xs"
                      >
                        <span
                          className={`w-6 text-sm font-semibold tabular-nums ${
                            index === 0 ? "text-accent" : "text-faint"
                          }`}
                        >
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span className="text-ink min-w-0 flex-1 truncate font-medium">
                          {entry.artist}
                        </span>
                        <span className="text-accent font-mono text-[13px] tabular-nums">
                          {entry.plays}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="min-w-0 space-y-2">
                  <h3 className="text-magenta font-mono text-[13px] font-bold tracking-[0.2em] uppercase">
                    Top tracks
                  </h3>
                  <ol className="space-y-1">
                    {data.top_tracks.map((entry, index) => (
                      <li
                        key={`${entry.title}-${entry.artist}`}
                        className="flex items-center gap-3 py-1.5 font-mono text-xs"
                      >
                        <span
                          className={`w-6 text-sm font-semibold tabular-nums ${
                            index === 0 ? "text-accent" : "text-faint"
                          }`}
                        >
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="text-ink block truncate font-medium">{entry.title}</span>
                          <span className="text-muted block truncate text-sm">{entry.artist}</span>
                        </span>
                        <span className="text-accent font-mono text-[13px] tabular-nums">
                          {entry.plays}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="min-w-0 space-y-2">
                  <h3 className="text-magenta font-mono text-[13px] font-bold tracking-[0.2em] uppercase">
                    Top albums
                  </h3>
                  {data.top_albums.length === 0 ? (
                    <p className="text-muted py-1.5 text-sm">No album data.</p>
                  ) : (
                    <ol className="space-y-1">
                      {data.top_albums.map((entry, index) => (
                        <li
                          key={`${entry.album}-${entry.artist}`}
                          className="flex items-center gap-3 py-1.5 font-mono text-xs"
                        >
                          <span
                            className={`w-6 text-sm font-semibold tabular-nums ${
                              index === 0 ? "text-accent" : "text-faint"
                            }`}
                          >
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="text-ink block truncate font-medium">
                              {entry.album}
                            </span>
                            <span className="text-muted block truncate text-sm">
                              {entry.artist}
                            </span>
                          </span>
                          <span className="text-accent font-mono text-[13px] tabular-nums">
                            {entry.plays}
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-magenta font-mono text-[13px] font-bold tracking-[0.2em] uppercase">
                    Listening clock
                  </h3>
                  <span className="text-faint font-mono text-[13px] tracking-[0.16em] uppercase">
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
                  className="flex h-28 items-end gap-1"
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
                          className={`block w-full rounded-t-sm ${
                            entry.scrobbles > 0
                              ? "bg-accent shadow-[0_0_8px_rgba(0,240,255,0.45)]"
                              : "bg-line-soft"
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>
                <div
                  aria-hidden="true"
                  className="text-muted flex justify-between font-mono text-[13px]"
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
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-ink font-display text-xl font-bold tracking-[0.05em] uppercase">
          Public playlists
        </h2>
        {playlists.length > 0 && (
          <span className="text-muted font-mono text-[13px] font-medium tracking-wide uppercase">
            {playlists.length} {playlists.length === 1 ? "playlist" : "playlists"}
          </span>
        )}
      </div>

      {loading ? (
        <LoadingSignal label="Loading playlists" className="py-2" />
      ) : playlists.length === 0 ? (
        <p className="text-muted font-mono text-xs">No public playlists yet.</p>
      ) : (
        <ul className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
          {playlists.map((playlist) => (
            <li key={playlist.id}>
              <a
                href={`/?playlist=${playlist.id}`}
                className="group focus-visible:ring-accent/50 flex h-full items-center gap-3.5 py-1 focus:outline-none focus-visible:ring-2"
              >
                <Cover
                  url={playlist.cover_url}
                  alt={playlist.name}
                  className="h-14 w-14 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-ink group-hover:text-magenta font-display truncate text-sm font-bold tracking-[0.03em] uppercase transition-colors">
                    {playlist.name}
                  </p>
                  <p className="text-muted mt-0.5 truncate font-mono text-[13px]">
                    {playlist.description || "No description"}
                  </p>
                  <p className="text-muted mt-1 flex items-center gap-1.5 font-mono text-[13px]">
                    <Globe className="text-accent h-3 w-3" />
                    <span>
                      {playlist.track_count} {playlist.track_count === 1 ? "track" : "tracks"}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-accent inline-flex items-center gap-1 font-bold">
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
        className="cyber-cut border-accent/50 bg-accent-soft text-accent hover:border-accent hover:text-ink border px-4 py-2 font-mono text-[14px] font-bold tracking-[0.1em] uppercase shadow-[0_0_14px_rgba(0,240,255,0.12)] transition-colors hover:bg-[#0a3d50]"
      >
        Sign in to follow
      </a>
    );
  }
  return null;
}

function ProfileDisclosure({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <details
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className="group border-line-soft border-t pt-5"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="text-ink font-display block text-xl font-bold tracking-[0.05em] uppercase">
            {title}
          </span>
          <span className="text-muted mt-1 block font-mono text-[13px]">{subtitle}</span>
        </span>
        <span
          aria-hidden="true"
          className="text-accent group-open:text-magenta shrink-0 font-mono text-[13px] font-bold tracking-[0.14em] uppercase transition-colors"
        >
          {open ? "Hide" : "Show"}
        </span>
      </summary>
      {open && <div className="pt-6">{children}</div>}
    </details>
  );
}

export function ProfilePage({ username }: { username: string }) {
  const [profileVersion, setProfileVersion] = useState(0);
  const profile = useApi<Profile>(`/users/${username}`, profileVersion);
  const title = profile.data ? (profile.data.display_name ?? profile.data.username) : null;

  useEffect(() => {
    document.title = title ? `${title} · Auralus` : "Auralus";
    return () => {
      document.title = "AURALIS // RETRO CYBER RADIO";
    };
  }, [title]);

  return (
    <div className="app-canvas text-ink h-screen w-screen overflow-y-auto font-sans">
      <div className="mx-auto max-w-4xl space-y-8 px-6 py-8">
        <a
          href="/"
          className="text-muted hover:text-accent inline-flex items-center gap-1.5 font-mono text-[13px] font-bold tracking-[0.2em] uppercase transition-colors"
        >
          <span>←</span>
          <span>Back to the player</span>
        </a>

        {profile.loading && (
          <div role="status" aria-live="polite" className="flex items-center gap-5 py-2">
            <div className="border-magenta/40 bg-subtle h-20 w-20 shrink-0 animate-pulse rounded-full border" />
            <div className="space-y-3">
              <LoadingSignal label="Loading profile" />
              <div className="bg-subtle/70 h-3 w-40 animate-pulse rounded-full" />
              <div className="bg-subtle/50 h-3 w-24 animate-pulse rounded-full" />
            </div>
          </div>
        )}

        {profile.error && (
          <p role="alert" className="text-danger font-mono text-[13px]">
            {describeError(profile.error)}
          </p>
        )}

        {profile.data && (
          <>
            <header className="flex flex-wrap items-center gap-5">
              {profile.data.avatar_url ? (
                <img
                  src={profile.data.avatar_url}
                  alt={title ?? profile.data.username}
                  className="border-magenta h-20 w-20 shrink-0 rounded-full border object-cover"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="border-magenta bg-subtle flex h-20 w-20 shrink-0 items-center justify-center rounded-full border"
                >
                  <span className="neon-magenta font-display text-3xl font-black uppercase">
                    {profile.data.username.slice(0, 1)}
                  </span>
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-accent font-mono text-[13px] font-bold tracking-[0.24em] uppercase">
                  Operator profile
                </p>
                <h1 className="chromatic-text text-ink font-display truncate text-3xl font-black tracking-tight uppercase">
                  {title}
                </h1>
                <p className="text-muted font-mono text-xs">@{profile.data.username}</p>
                <p className="text-muted mt-1.5 flex items-center gap-2 font-mono text-[13px] tracking-wider uppercase">
                  <span>
                    <strong className="text-accent font-bold tabular-nums">
                      {profile.data.followers}
                    </strong>{" "}
                    {profile.data.followers === 1 ? "follower" : "followers"}
                  </span>
                  <span aria-hidden="true" className="text-faint">
                    ·
                  </span>
                  <span>
                    <strong className="text-magenta font-bold tabular-nums">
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
            <PublicPlaylistsSection username={profile.data.username} isMe={profile.data.is_me} />

            <section className="space-y-3">
              <h2 className="text-ink font-display text-xl font-bold tracking-[0.05em] uppercase">
                Recent listens
              </h2>
              <RecentList username={profile.data.username} />
            </section>

            <ProfileDisclosure
              title="More insights"
              subtitle="Yearly wrapped and listening activity"
            >
              <div className="space-y-10">
                <WrappedCard username={profile.data.username} />
                <ActivityHeatmap username={profile.data.username} />
              </div>
            </ProfileDisclosure>
          </>
        )}
      </div>
    </div>
  );
}
