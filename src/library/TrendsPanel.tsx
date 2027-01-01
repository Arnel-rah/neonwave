import { useState, type ReactNode } from "react";
import { TrendingUp } from "lucide-react";

import { Cover } from "../profile/Cover";
import { describeError, formatMinutes } from "../profile/format";
import { useApi } from "../profile/useApi";
import type {
  PublicTrends,
  TrendAlbum,
  TrendArtist,
  TrendPeriod,
  TrendTrack,
} from "../types/trends";
import { artistInitials, readTrendsPeriod, saveTrendsPeriod } from "./trends";

const PERIODS: { id: TrendPeriod; label: string }[] = [
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
  { id: "year", label: "Year" },
  { id: "all", label: "All time" },
];

function formatCount(value: number): string {
  return value.toLocaleString("en-US");
}

function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${formatCount(count)} ${count === 1 ? singular : pluralForm}`;
}

function PlaysStat({ plays }: { plays: number }) {
  return (
    <span className="shrink-0 text-right">
      <span className="text-ink block font-sans text-sm font-semibold tabular-nums">
        {formatCount(plays)}
      </span>
      <span className="text-muted block font-sans text-xs">{plays === 1 ? "play" : "plays"}</span>
    </span>
  );
}

function RankNumber({ index }: { index: number }) {
  return (
    <span
      className={`w-5 shrink-0 font-sans text-xs font-medium tabular-nums ${
        index === 0 ? "text-magenta" : "text-faint"
      }`}
    >
      {String(index + 1).padStart(2, "0")}
    </span>
  );
}

function ArtistBadge({ artist, highlight }: { artist: string; highlight: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex h-8 w-8 shrink-0 items-center justify-center font-sans text-xs font-semibold ${
        highlight ? "text-magenta" : "text-muted"
      }`}
    >
      {artistInitials(artist)}
    </span>
  );
}

function RankingPanel({
  title,
  empty,
  children,
}: {
  title: string;
  empty: boolean;
  children: ReactNode;
}) {
  return (
    <article className="min-w-0 space-y-2">
      <h3 className="text-muted font-sans text-sm font-semibold">{title}</h3>
      {empty ? (
        <p className="text-muted py-2 font-sans text-sm">No listens yet.</p>
      ) : (
        <ol className="space-y-1">{children}</ol>
      )}
    </article>
  );
}

function ArtistsRanking({ artists }: { artists: TrendArtist[] }) {
  return (
    <RankingPanel title="Top artists" empty={artists.length === 0}>
      {artists.map((entry, index) => (
        <li key={entry.artist} className="flex items-center gap-3 py-2">
          <RankNumber index={index} />
          <ArtistBadge artist={entry.artist} highlight={index === 0} />
          <div className="min-w-0 flex-1">
            <p className="text-ink truncate font-sans text-sm font-medium">{entry.artist}</p>
            <p className="text-muted mt-0.5 truncate font-sans text-xs">
              {plural(entry.listeners, "listener")} · {formatMinutes(entry.minutes)}
            </p>
          </div>
          <PlaysStat plays={entry.plays} />
        </li>
      ))}
    </RankingPanel>
  );
}

function AlbumsRanking({ albums }: { albums: TrendAlbum[] }) {
  return (
    <RankingPanel title="Top albums" empty={albums.length === 0}>
      {albums.map((entry, index) => (
        <li key={`${entry.album}-${entry.artist}`} className="flex items-center gap-3 py-2">
          <RankNumber index={index} />
          <Cover url={entry.cover_url} alt={entry.album} className="h-10 w-10" />
          <div className="min-w-0 flex-1">
            <p className="text-ink truncate font-sans text-sm font-medium">{entry.album}</p>
            <p className="text-muted mt-0.5 truncate font-sans text-xs">
              {entry.artist} · {plural(entry.listeners, "listener")}
            </p>
          </div>
          <PlaysStat plays={entry.plays} />
        </li>
      ))}
    </RankingPanel>
  );
}

function TracksRanking({ tracks }: { tracks: TrendTrack[] }) {
  return (
    <RankingPanel title="Top tracks" empty={tracks.length === 0}>
      {tracks.map((entry, index) => (
        <li key={`${entry.title}-${entry.artist}`} className="flex items-center gap-3 py-2">
          <RankNumber index={index} />
          <Cover url={entry.cover_url} alt={entry.title} className="h-10 w-10" />
          <div className="min-w-0 flex-1">
            <p className="text-ink truncate font-sans text-sm font-medium">{entry.title}</p>
            <p className="text-muted mt-0.5 truncate font-sans text-xs">
              {entry.artist}
              {entry.album ? ` · ${entry.album}` : ""}
            </p>
          </div>
          <PlaysStat plays={entry.plays} />
        </li>
      ))}
    </RankingPanel>
  );
}

function TrendsSkeleton() {
  return (
    <div aria-hidden="true" className="space-y-4">
      <div className="space-y-2 py-4">
        <div className="bg-subtle/60 h-4 w-32 animate-pulse rounded-full" />
        <div className="bg-subtle/60 h-4 w-20 animate-pulse rounded-full" />
      </div>
    </div>
  );
}

export function TrendsPanel({ refreshToken = 0 }: { refreshToken?: number }) {
  const [period, setPeriod] = useState<TrendPeriod>(readTrendsPeriod);
  const { data, error, loading } = useApi<PublicTrends>(
    `/discover/trends?period=${period}`,
    refreshToken,
  );

  function selectPeriod(next: TrendPeriod) {
    setPeriod(next);
    saveTrendsPeriod(next);
  }

  return (
    <section aria-labelledby="public-trends-heading" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="text-magenta h-5 w-5" aria-hidden="true" />
            <h2 id="public-trends-heading" className="text-ink font-sans text-xl font-semibold">
              Public trends
            </h2>
          </div>
          <p className="text-muted mt-1 font-sans text-sm">
            What public profiles are listening to across Auralus.
          </p>
        </div>
        <div role="tablist" aria-label="Trend period" className="flex flex-wrap items-center gap-1">
          {PERIODS.map((option) => {
            const active = option.id === period;
            return (
              <button
                key={option.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => selectPeriod(option.id)}
                className={`cursor-pointer rounded-full px-3 py-1.5 font-sans text-sm font-medium transition-colors ${
                  active ? "text-magenta" : "text-muted hover:text-ink"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {loading && !data && <TrendsSkeleton />}

      {error && (
        <p role="alert" className="text-danger font-sans text-sm">
          {describeError(error)}
        </p>
      )}

      {data && data.scrobbles === 0 && (
        <div className="py-8 text-center">
          <TrendingUp className="text-magenta mx-auto h-6 w-6" aria-hidden="true" />
          <p className="text-ink mt-3 font-sans text-sm font-medium">
            No public listens in this period
          </p>
          <p className="text-muted mt-1 font-sans text-sm">
            Public profiles will shape these trends as they scrobble.
          </p>
        </div>
      )}

      {data && data.scrobbles > 0 && (
        <>
          <dl className="flex flex-wrap gap-x-10 gap-y-4">
            {[
              { label: "Listens", value: data.scrobbles, accent: "text-magenta" },
              { label: "Listeners", value: data.listeners, accent: "text-ink" },
              { label: "Artists", value: data.artists, accent: "text-ink" },
              { label: "Albums", value: data.albums, accent: "text-ink" },
            ].map((metric) => (
              <div key={metric.label}>
                <dt className="text-muted font-sans text-xs font-medium">{metric.label}</dt>
                <dd
                  className={`mt-1 font-sans text-2xl font-semibold tabular-nums ${metric.accent}`}
                >
                  {formatCount(metric.value)}
                </dd>
              </div>
            ))}
          </dl>

          <div className="grid gap-8 lg:grid-cols-3">
            <ArtistsRanking artists={data.top_artists} />
            <AlbumsRanking albums={data.top_albums} />
            <TracksRanking tracks={data.top_tracks} />
          </div>
        </>
      )}
    </section>
  );
}
