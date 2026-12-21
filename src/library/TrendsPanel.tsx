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
      <span className="block font-mono text-sm font-semibold text-slate-100 tabular-nums">
        {formatCount(plays)}
      </span>
      <span className="block font-mono text-[9px] tracking-[0.12em] text-slate-500 uppercase">
        {plays === 1 ? "play" : "plays"}
      </span>
    </span>
  );
}

function RankNumber({ index }: { index: number }) {
  return (
    <span
      className={`w-5 shrink-0 font-mono text-[11px] font-semibold tabular-nums ${
        index === 0 ? "text-[#e879f9]" : "text-slate-600"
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
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold tracking-tight uppercase ring-1 ${
        highlight
          ? "bg-linear-to-br from-[#38bdf8]/30 via-[#1c192b] to-[#e879f9]/30 text-white ring-[#38bdf8]/30"
          : "bg-[#242038] text-slate-300 ring-white/10"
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
    <article className="rounded-2xl bg-[#1c192b]/75 p-5 shadow-[inset_0_1px_rgba(255,255,255,0.04),0_12px_28px_-18px_rgba(7,6,14,0.9)]">
      <h3 className="font-mono text-[11px] font-semibold tracking-[0.18em] text-slate-300 uppercase">
        {title}
      </h3>
      {empty ? (
        <p className="mt-3 px-2 py-2 text-sm text-slate-500">No listens yet.</p>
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
        <li key={entry.artist} className="flex items-center gap-3 rounded-xl px-2 py-2">
          <RankNumber index={index} />
          <ArtistBadge artist={entry.artist} highlight={index === 0} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-100">{entry.artist}</p>
            <p className="mt-0.5 truncate font-mono text-[10px] text-slate-500">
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
          className="flex items-center gap-3 rounded-xl px-2 py-2"
        >
          <RankNumber index={index} />
          <Cover url={entry.cover_url} alt={entry.album} className="h-10 w-10 rounded-lg" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-100">{entry.album}</p>
            <p className="mt-0.5 truncate font-mono text-[10px] text-slate-500">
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
          className="flex items-center gap-3 rounded-xl px-2 py-2"
        >
          <RankNumber index={index} />
          <Cover url={entry.cover_url} alt={entry.title} className="h-10 w-10 rounded-lg" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-100">{entry.title}</p>
            <p className="mt-0.5 truncate font-mono text-[10px] text-slate-500">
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
          <div key={index} className="h-20 animate-pulse rounded-2xl bg-[#1c192b]" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {[0, 1, 2].map((index) => (
          <div key={index} className="h-80 animate-pulse rounded-2xl bg-[#1c192b]" />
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
            <TrendingUp className="h-5 w-5 text-[#e879f9]" aria-hidden="true" />
            <h2
              id="public-trends-heading"
              className="text-xl font-bold tracking-tight text-slate-100"
            >
              Public trends
            </h2>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            What public profiles are listening to across Auralus.
          </p>
        </div>
        <div
          role="tablist"
          aria-label="Trend period"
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
                    ? "bg-[#e879f9] text-[#200b24] shadow-[0_0_14px_rgba(232,121,249,0.35)]"
                    : "text-slate-400 hover:text-slate-100"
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
          className="rounded-xl bg-rose-500/10 px-4 py-3 text-sm text-rose-300 shadow-[inset_2px_0_0_#fb7185]"
        >
          {describeError(error)}
        </p>
      )}

      {data && data.scrobbles === 0 && (
        <div className="rounded-2xl bg-[#1c192b]/65 px-5 py-10 text-center shadow-[inset_0_1px_rgba(255,255,255,0.04)]">
          <TrendingUp className="mx-auto h-6 w-6 text-[#e879f9]/70" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-slate-200">
            No public listens in this period
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Public profiles will shape these trends as they scrobble.
          </p>
        </div>
      )}

      {data && data.scrobbles > 0 && (
        <>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Listens", value: data.scrobbles, accent: "text-[#38bdf8]" },
              { label: "Listeners", value: data.listeners, accent: "text-[#e879f9]" },
              { label: "Artists", value: data.artists, accent: "text-slate-100" },
              { label: "Albums", value: data.albums, accent: "text-slate-100" },
            ].map((metric) => (
              <div
                key={metric.label}
                className="rounded-2xl bg-[#1c192b]/75 px-4 py-3 shadow-[inset_0_1px_rgba(255,255,255,0.04),0_12px_28px_-18px_rgba(7,6,14,0.9)]"
              >
                <dt className="font-mono text-[10px] font-medium tracking-[0.14em] text-slate-400 uppercase">
                  {metric.label}
                </dt>
                <dd
                  className={`mt-1 font-mono text-2xl font-bold tracking-tight tabular-nums ${metric.accent}`}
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
