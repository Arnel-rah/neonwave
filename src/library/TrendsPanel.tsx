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
      <span className="text-ink block text-sm font-semibold tabular-nums">
        {formatCount(plays)}
      </span>
      <span className="text-muted block text-[9px] tracking-[0.12em] uppercase">
        {plays === 1 ? "play" : "plays"}
      </span>
    </span>
  );
}

function RankNumber({ index }: { index: number }) {
  return (
    <span
      className={`w-5 shrink-0 text-[11px] font-semibold tabular-nums ${
        index === 0 ? "text-accent" : "text-faint"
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
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[10px] font-bold tracking-tight uppercase ${
        highlight
          ? "bg-accent-soft text-accent ring-accent/30 ring-1"
          : "bg-subtle text-ink-2 ring-line ring-1"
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
    <article className="border-line bg-surface rounded-xl border p-5">
      <h3 className="text-muted text-[11px] font-semibold tracking-[0.18em] uppercase">{title}</h3>
      {empty ? (
        <p className="text-muted mt-3 px-2 py-2 text-sm">No listens yet.</p>
      ) : (
        <ol className="mt-3 space-y-1">{children}</ol>
      )}
    </article>
  );
}

function ArtistsRanking({ artists }: { artists: TrendArtist[] }) {
  return (
    <RankingPanel title="Top artists" empty={artists.length === 0}>
      {artists.map((entry, index) => (
        <li key={entry.artist} className="flex items-center gap-3 rounded-lg px-2 py-2">
          <RankNumber index={index} />
          <ArtistBadge artist={entry.artist} highlight={index === 0} />
          <div className="min-w-0 flex-1">
            <p className="text-ink truncate text-sm font-medium">{entry.artist}</p>
            <p className="text-muted mt-0.5 truncate text-[10px]">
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
        <li
          key={`${entry.album}-${entry.artist}`}
          className="flex items-center gap-3 rounded-lg px-2 py-2"
        >
          <RankNumber index={index} />
          <Cover
            url={entry.cover_url}
            alt={entry.album}
            className="border-line-soft h-10 w-10 rounded-lg border"
          />
          <div className="min-w-0 flex-1">
            <p className="text-ink truncate text-sm font-medium">{entry.album}</p>
            <p className="text-muted mt-0.5 truncate text-[10px]">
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
        <li
          key={`${entry.title}-${entry.artist}`}
          className="flex items-center gap-3 rounded-lg px-2 py-2"
        >
          <RankNumber index={index} />
          <Cover
            url={entry.cover_url}
            alt={entry.title}
            className="border-line-soft h-10 w-10 rounded-lg border"
          />
          <div className="min-w-0 flex-1">
            <p className="text-ink truncate text-sm font-medium">{entry.title}</p>
            <p className="text-muted mt-0.5 truncate text-[10px]">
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
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="bg-subtle h-20 animate-pulse rounded-xl" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {[0, 1, 2].map((index) => (
          <div key={index} className="bg-subtle h-80 animate-pulse rounded-xl" />
        ))}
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
            <TrendingUp className="text-accent h-5 w-5" aria-hidden="true" />
            <h2 id="public-trends-heading" className="text-ink text-xl font-bold tracking-tight">
              Public trends
            </h2>
          </div>
          <p className="text-muted mt-1 text-sm">
            What public profiles are listening to across Auralus.
          </p>
        </div>
        <div
          role="tablist"
          aria-label="Trend period"
          className="border-line bg-subtle flex gap-1 rounded-lg border p-1"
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
                className={`cursor-pointer rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  active ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink"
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
        <p
          role="alert"
          className="border-danger/20 bg-danger-soft text-danger rounded-lg border px-4 py-3 text-sm"
        >
          {describeError(error)}
        </p>
      )}

      {data && data.scrobbles === 0 && (
        <div className="border-line bg-surface rounded-xl border px-5 py-10 text-center">
          <TrendingUp className="text-muted mx-auto h-6 w-6" aria-hidden="true" />
          <p className="text-ink mt-3 text-sm font-medium">No public listens in this period</p>
          <p className="text-muted mt-1 text-xs">
            Public profiles will shape these trends as they scrobble.
          </p>
        </div>
      )}

      {data && data.scrobbles > 0 && (
        <>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Listens", value: data.scrobbles, accent: "text-accent" },
              { label: "Listeners", value: data.listeners, accent: "text-ink" },
              { label: "Artists", value: data.artists, accent: "text-ink" },
              { label: "Albums", value: data.albums, accent: "text-ink" },
            ].map((metric) => (
              <div
                key={metric.label}
                className="border-line bg-surface rounded-xl border px-4 py-3"
              >
                <dt className="text-muted text-[10px] font-medium tracking-[0.14em] uppercase">
                  {metric.label}
                </dt>
                <dd
                  className={`mt-1 text-2xl font-bold tracking-tight tabular-nums ${metric.accent}`}
                >
                  {formatCount(metric.value)}
                </dd>
              </div>
            ))}
          </dl>

          <div className="grid gap-4 lg:grid-cols-3">
            <ArtistsRanking artists={data.top_artists} />
            <AlbumsRanking albums={data.top_albums} />
            <TracksRanking tracks={data.top_tracks} />
          </div>
        </>
      )}
    </section>
  );
}
