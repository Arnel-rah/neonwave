import { useEffect, useState, type ReactNode } from "react";
import { Globe, Play } from "lucide-react";

import { useAuth } from "../auth/AuthContext";
import { Button } from "../components/ui/Button";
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
        <p className="text-magenta flex items-center gap-2 font-sans text-sm font-medium">
          <span className="bg-magenta h-2 w-2 animate-pulse rounded-full" />
          Listening now
        </p>
        <p className="text-ink mt-1 truncate font-sans text-lg font-semibold">{data.title}</p>
        <p className="text-muted truncate font-sans text-sm">{data.artist}</p>
      </div>
    </section>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-muted font-sans text-sm font-medium">{label}</p>
      <p className="text-magenta mt-1 font-sans text-3xl font-semibold tabular-nums">{value}</p>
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
        <h2 className="text-ink font-sans text-xl font-semibold">Statistics</h2>
        <div role="tablist" aria-label="Period" className="flex flex-wrap items-center gap-1">
          {PERIODS.map((option) => {
            const active = option.id === period;
            return (
              <Button
                key={option.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => selectPeriod(option.id)}
                variant="ghost"
                size="sm"
                className={`${active ? "text-accent" : "text-muted hover:text-magenta"}`}
              >
                {option.label}
              </Button>
            );
          })}
        </div>
      </div>

      {loading && <LoadingSignal label="Loading statistics" className="py-4" />}
      {error && (
        <p role="alert" className="text-danger font-sans text-sm">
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
            <p className="text-muted py-4 font-sans text-sm">No listens in this period.</p>
          ) : (
            <>
              <div className="grid gap-8 md:grid-cols-3">
                <div className="min-w-0 space-y-2">
                  <h3 className="text-muted font-sans text-sm font-semibold">Top artists</h3>
                  <ol className="space-y-1">
                    {data.top_artists.map((entry, index) => (
                      <li
                        key={entry.artist}
                        className="flex items-center gap-3 py-1.5 font-sans text-sm"
                      >
                        <span
                          className={`w-6 text-sm font-semibold tabular-nums ${
                            index === 0 ? "text-magenta" : "text-faint"
                          }`}
                        >
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span className="text-ink min-w-0 flex-1 truncate font-medium">
                          {entry.artist}
                        </span>
                        <span className="text-muted font-sans text-xs tabular-nums">
                          {entry.plays}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="min-w-0 space-y-2">
                  <h3 className="text-muted font-sans text-sm font-semibold">Top tracks</h3>
                  <ol className="space-y-1">
                    {data.top_tracks.map((entry, index) => (
                      <li
                        key={`${entry.title}-${entry.artist}`}
                        className="flex items-center gap-3 py-1.5 font-sans text-sm"
                      >
                        <span
                          className={`w-6 text-sm font-semibold tabular-nums ${
                            index === 0 ? "text-magenta" : "text-faint"
                          }`}
                        >
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="text-ink block truncate font-medium">{entry.title}</span>
                          <span className="text-muted block truncate text-sm">{entry.artist}</span>
                        </span>
                        <span className="text-muted font-sans text-xs tabular-nums">
                          {entry.plays}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="min-w-0 space-y-2">
                  <h3 className="text-muted font-sans text-sm font-semibold">Top albums</h3>
                  {data.top_albums.length === 0 ? (
                    <p className="text-muted py-1.5 text-sm">No album data.</p>
                  ) : (
                    <ol className="space-y-1">
                      {data.top_albums.map((entry, index) => (
                        <li
                          key={`${entry.album}-${entry.artist}`}
                          className="flex items-center gap-3 py-1.5 font-sans text-sm"
                        >
                          <span
                            className={`w-6 text-sm font-semibold tabular-nums ${
                              index === 0 ? "text-magenta" : "text-faint"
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
                          <span className="text-muted font-sans text-xs tabular-nums">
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
                  <h3 className="text-muted font-sans text-sm font-semibold">Listening clock</h3>
                  <span className="text-muted font-sans text-xs">UTC</span>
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
                            entry.scrobbles > 0 ? "bg-accent" : "bg-line-soft"
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>
                <div
                  aria-hidden="true"
                  className="text-muted flex justify-between font-sans text-xs"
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
        <h2 className="text-ink font-sans text-xl font-semibold">Public playlists</h2>
        {playlists.length > 0 && (
          <span className="text-muted font-sans text-sm">
            {playlists.length} {playlists.length === 1 ? "playlist" : "playlists"}
          </span>
        )}
      </div>

      {loading ? (
        <LoadingSignal label="Loading playlists" className="py-2" />
      ) : playlists.length === 0 ? (
        <p className="text-muted font-sans text-sm">No public playlists yet.</p>
      ) : (
        <ul className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
          {playlists.map((playlist) => (
            <li key={playlist.id}>
              <a
                href={`/?playlist=${playlist.id}`}
                className="group focus-visible:ring-accent/50 flex h-full items-center gap-3.5 rounded-xl py-2 focus:outline-none focus-visible:ring-2"
              >
                <Cover
                  url={playlist.cover_url}
                  alt={playlist.name}
                  className="h-14 w-14 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-ink group-hover:text-magenta truncate font-sans text-sm font-medium transition-colors">
                    {playlist.name}
                  </p>
                  <p className="text-muted mt-0.5 truncate font-sans text-sm">
                    {playlist.description || "No description"}
                  </p>
                  <p className="text-muted mt-1 flex items-center gap-1.5 font-sans text-xs">
                    <Globe className="text-magenta h-3 w-3" />
                    <span>
                      {playlist.track_count} {playlist.track_count === 1 ? "track" : "tracks"}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-magenta inline-flex items-center gap-1 font-medium">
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
        className="text-magenta hover:text-ink rounded-full px-4 py-2 font-sans text-sm font-medium transition-colors"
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
          <span className="text-ink block font-sans text-xl font-semibold">{title}</span>
          <span className="text-muted mt-1 block font-sans text-sm">{subtitle}</span>
        </span>
        <span
          aria-hidden="true"
          className="text-muted group-open:text-magenta shrink-0 font-sans text-sm font-medium transition-colors"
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
    <div className="bg-page text-ink h-screen w-screen overflow-y-auto font-sans">
      <div className="mx-auto max-w-4xl space-y-8 px-6 py-8">
        <a
          href="/"
          className="text-muted hover:text-ink inline-flex items-center gap-2 rounded-full py-2 font-sans text-sm font-medium transition-colors"
        >
          <span aria-hidden="true">←</span>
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
          <p role="alert" className="text-danger font-sans text-sm">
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
                  <span className="text-magenta font-sans text-3xl font-semibold">
                    {profile.data.username.slice(0, 1)}
                  </span>
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-muted font-sans text-sm font-medium">Operator profile</p>
                <h1 className="text-ink truncate font-sans text-3xl font-semibold">{title}</h1>
                <p className="text-muted font-sans text-sm">@{profile.data.username}</p>
                <p className="text-muted mt-1.5 flex items-center gap-2 font-sans text-sm">
                  <span>
                    <strong className="text-magenta font-semibold tabular-nums">
                      {profile.data.followers}
                    </strong>{" "}
                    {profile.data.followers === 1 ? "follower" : "followers"}
                  </span>
                  <span aria-hidden="true" className="text-faint">
                    ·
                  </span>
                  <span>
                    <strong className="text-ink-2 font-semibold tabular-nums">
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
              <h2 className="text-ink font-sans text-xl font-semibold">Recent listens</h2>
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
