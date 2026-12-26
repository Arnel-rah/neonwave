import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";

import { Button } from "../components/ui/Button";
import type { Wrapped } from "../types/profile";
import { formatActivityDate } from "./activity";
import { describeError, formatMinutes } from "./format";
import { useApi } from "./useApi";
import { formatWrappedHour, formatWrappedSummary } from "./wrapped";

const YEARS_BACK = 3;

interface WrappedEntry {
  key: string;
  label: string;
  sub?: string;
  plays: number;
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-line bg-page rounded-lg border px-4 py-3">
      <p className="text-muted text-[10px] font-medium tracking-[0.14em] uppercase">{label}</p>
      <p className="text-ink mt-1 text-2xl font-bold tracking-tight tabular-nums">{value}</p>
    </div>
  );
}

function WrappedRanking({ title, entries }: { title: string; entries: WrappedEntry[] }) {
  return (
    <div className="border-line bg-page rounded-lg border p-4">
      <h4 className="text-muted text-[10px] font-semibold tracking-[0.18em] uppercase">{title}</h4>
      {entries.length === 0 ? (
        <p className="text-muted mt-3 text-sm">No data yet.</p>
      ) : (
        <ol className="mt-3 space-y-2">
          {entries.map((entry, index) => (
            <li key={entry.key} className="flex items-center gap-3 text-sm">
              <span
                className={`w-4 shrink-0 text-[11px] tabular-nums ${
                  index === 0 ? "text-accent" : "text-faint"
                }`}
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="min-w-0 flex-1">
                <span className="text-ink block truncate font-medium">{entry.label}</span>
                {entry.sub && (
                  <span className="text-muted block truncate text-xs">{entry.sub}</span>
                )}
              </span>
              <span className="bg-subtle text-muted shrink-0 rounded-full px-2 py-0.5 text-[11px] tabular-nums">
                {entry.plays}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function WrappedCard({ username }: { username: string }) {
  const thisYear = new Date().getUTCFullYear();
  const years = Array.from({ length: YEARS_BACK + 1 }, (_, index) => thisYear - index);
  const [year, setYear] = useState(thisYear);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const { data, error, loading } = useApi<Wrapped>(`/users/${username}/wrapped?year=${year}`);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  async function handleCopy() {
    if (!data) return;
    const profileUrl = `${window.location.origin}/u/${username}`;
    try {
      await navigator.clipboard.writeText(formatWrappedSummary(data, username, profileUrl));
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-ink text-xl font-bold tracking-tight">Wrapped</h2>
          <p className="text-muted mt-1 text-sm">Your year in music, at a glance.</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label="Wrapped year"
            value={year}
            onChange={(event) => {
              setYear(Number(event.target.value));
              setCopied(false);
            }}
            className="border-line bg-surface text-ink focus-visible:border-accent focus-visible:ring-accent/30 cursor-pointer rounded-lg border px-3 py-2 text-xs outline-none focus-visible:ring-2"
          >
            {years.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          <Button
            variant="surface"
            size="sm"
            className="gap-1.5"
            disabled={!data || data.scrobbles === 0}
            onClick={() => void handleCopy()}
          >
            {copied ? (
              <Check className="text-accent h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copied ? "Copied" : "Copy summary"}
          </Button>
        </div>
      </div>

      {loading && !data && (
        <div aria-hidden="true" className="bg-subtle h-64 animate-pulse rounded-2xl" />
      )}

      {error && !data && (
        <p
          role="alert"
          className="border-danger/20 bg-danger-soft text-danger rounded-lg border px-4 py-3 text-sm"
        >
          {describeError(error)}
        </p>
      )}

      {data && data.scrobbles === 0 && (
        <div className="border-line bg-surface rounded-xl border px-5 py-8 text-center">
          <p className="text-ink text-sm font-medium">No listens in {data.year}</p>
          <p className="text-muted mt-1 text-xs">
            Play some music and your yearly recap will appear here.
          </p>
        </div>
      )}

      {data && data.scrobbles > 0 && (
        <article className="border-line bg-surface relative overflow-hidden rounded-2xl border p-5 sm:p-6">
          <header className="flex items-start justify-between gap-4">
            <div>
              <p className="text-accent text-[11px] font-semibold tracking-[0.22em] uppercase">
                Wrapped {data.year}
              </p>
              <h3 className="text-ink mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
                Your year in music
              </h3>
            </div>
            <span className="bg-subtle text-muted rounded-full px-2.5 py-1 text-[10px] tracking-[0.16em] uppercase">
              Auralus
            </span>
          </header>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label="Listens" value={data.scrobbles.toLocaleString("en-US")} />
            <StatTile label="Time listened" value={formatMinutes(data.minutes)} />
            <StatTile label="Artists" value={data.unique_artists.toLocaleString("en-US")} />
            <StatTile label="Albums" value={data.unique_albums.toLocaleString("en-US")} />
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <WrappedRanking
              title="Top artists"
              entries={data.top_artists.map((entry) => ({
                key: entry.artist,
                label: entry.artist,
                plays: entry.plays,
              }))}
            />
            <WrappedRanking
              title="Top tracks"
              entries={data.top_tracks.map((entry) => ({
                key: `${entry.title}-${entry.artist}`,
                label: entry.title,
                sub: entry.artist,
                plays: entry.plays,
              }))}
            />
            <WrappedRanking
              title="Top albums"
              entries={data.top_albums.map((entry) => ({
                key: `${entry.album}-${entry.artist}`,
                label: entry.album,
                sub: entry.artist,
                plays: entry.plays,
              }))}
            />

            <div className="border-line bg-page rounded-lg border p-4">
              <h4 className="text-muted text-[10px] font-semibold tracking-[0.18em] uppercase">
                Signature moments
              </h4>
              <dl className="mt-3 space-y-3 text-sm">
                {data.busiest_day && (
                  <div>
                    <dt className="text-muted text-[10px] tracking-[0.14em] uppercase">
                      Busiest day
                    </dt>
                    <dd className="text-ink mt-0.5 font-semibold">
                      {formatActivityDate(data.busiest_day.date)}
                    </dd>
                    <dd className="text-muted text-xs">
                      {data.busiest_day.scrobbles}{" "}
                      {data.busiest_day.scrobbles === 1 ? "listen" : "listens"} ·{" "}
                      {formatMinutes(data.busiest_day.minutes)}
                    </dd>
                  </div>
                )}
                {data.top_hour && (
                  <div>
                    <dt className="text-muted text-[10px] tracking-[0.14em] uppercase">
                      Peak hour
                    </dt>
                    <dd className="text-ink mt-0.5 font-semibold">
                      {formatWrappedHour(data.top_hour.hour)}
                    </dd>
                    <dd className="text-muted text-xs">
                      {data.top_hour.scrobbles}{" "}
                      {data.top_hour.scrobbles === 1 ? "listen" : "listens"}
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="text-muted text-[10px] tracking-[0.14em] uppercase">
                    Active days
                  </dt>
                  <dd className="text-ink mt-0.5 font-semibold">
                    {data.active_days} {data.active_days === 1 ? "day" : "days"}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          <p className="text-muted mt-4 text-[10px] tracking-[0.12em] uppercase">
            {data.unique_tracks} unique {data.unique_tracks === 1 ? "track" : "tracks"} ·{" "}
            {data.unique_artists} {data.unique_artists === 1 ? "artist" : "artists"}
          </p>
        </article>
      )}
    </section>
  );
}
