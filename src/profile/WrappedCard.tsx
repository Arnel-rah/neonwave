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
    <div className="rounded-2xl bg-black/20 px-4 py-3 ring-1 ring-white/5">
      <p className="font-mono text-[10px] font-medium tracking-[0.14em] text-slate-400 uppercase">
        {label}
      </p>
      <p className="mt-1 font-mono text-2xl font-bold tracking-tight text-white tabular-nums">
        {value}
      </p>
    </div>
  );
}

function WrappedRanking({ title, entries }: { title: string; entries: WrappedEntry[] }) {
  return (
    <div className="rounded-2xl bg-black/20 p-4 ring-1 ring-white/5">
      <h4 className="font-mono text-[10px] font-semibold tracking-[0.18em] text-slate-400 uppercase">
        {title}
      </h4>
      {entries.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">No data yet.</p>
      ) : (
        <ol className="mt-3 space-y-2">
          {entries.map((entry, index) => (
            <li key={entry.key} className="flex items-center gap-3 text-sm">
              <span
                className={`w-4 shrink-0 font-mono text-[11px] tabular-nums ${
                  index === 0 ? "text-[#38bdf8]" : "text-slate-600"
                }`}
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={`block truncate font-medium ${
                    index === 0 ? "text-white" : "text-slate-200"
                  }`}
                >
                  {entry.label}
                </span>
                {entry.sub && (
                  <span className="block truncate text-xs text-slate-400">{entry.sub}</span>
                )}
              </span>
              <span className="shrink-0 rounded-full bg-white/5 px-2 py-0.5 font-mono text-[11px] text-slate-300 tabular-nums">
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
          <h2 className="text-xl font-bold tracking-tight text-slate-100">Wrapped</h2>
          <p className="mt-1 text-sm text-slate-400">Your year in music, at a glance.</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label="Wrapped year"
            value={year}
            onChange={(event) => {
              setYear(Number(event.target.value));
              setCopied(false);
            }}
            className="cursor-pointer rounded-lg bg-[#1c192b] px-3 py-2 font-mono text-xs text-slate-200 ring-1 ring-white/10 outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]/70"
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
              <Check className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copied ? "Copied" : "Copy summary"}
          </Button>
        </div>
      </div>

      {loading && !data && (
        <div aria-hidden="true" className="h-64 animate-pulse rounded-3xl bg-[#1c192b]" />
      )}

      {error && !data && (
        <p
          role="alert"
          className="rounded-xl bg-rose-500/10 px-4 py-3 text-sm text-rose-300 shadow-[inset_2px_0_0_#fb7185]"
        >
          {describeError(error)}
        </p>
      )}

      {data && data.scrobbles === 0 && (
        <div className="rounded-2xl bg-[#1c192b]/65 px-5 py-8 text-center shadow-[inset_0_1px_rgba(255,255,255,0.04)]">
          <p className="text-sm font-medium text-slate-200">No listens in {data.year}</p>
          <p className="mt-1 text-xs text-slate-400">
            Play some music and your yearly recap will appear here.
          </p>
        </div>
      )}

      {data && data.scrobbles > 0 && (
        <article className="relative overflow-hidden rounded-3xl bg-linear-to-br from-[#1a1030] via-[#24133a] to-[#0c1c2e] p-5 shadow-[0_24px_54px_-20px_rgba(7,6,14,0.95),inset_0_1px_rgba(255,255,255,0.08)] ring-1 ring-fuchsia-400/25 sm:p-6">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-16 h-56 w-56 rounded-full bg-[#e879f9]/15 blur-3xl"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 -left-20 h-64 w-64 rounded-full bg-[#38bdf8]/12 blur-3xl"
          />

          <header className="relative flex items-start justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] font-semibold tracking-[0.22em] text-fuchsia-300 uppercase">
                Wrapped {data.year}
              </p>
              <h3 className="mt-1 text-2xl font-black tracking-tight text-white sm:text-3xl">
                Your year in music
              </h3>
            </div>
            <span className="rounded-full bg-white/5 px-2.5 py-1 font-mono text-[10px] tracking-[0.16em] text-cyan-200 uppercase ring-1 ring-cyan-400/25">
              Auralus
            </span>
          </header>

          <div className="relative mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label="Listens" value={data.scrobbles.toLocaleString("en-US")} />
            <StatTile label="Time listened" value={formatMinutes(data.minutes)} />
            <StatTile label="Artists" value={data.unique_artists.toLocaleString("en-US")} />
            <StatTile label="Albums" value={data.unique_albums.toLocaleString("en-US")} />
          </div>

          <div className="relative mt-4 grid gap-3 md:grid-cols-2">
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

            <div className="rounded-2xl bg-black/20 p-4 ring-1 ring-white/5">
              <h4 className="font-mono text-[10px] font-semibold tracking-[0.18em] text-slate-400 uppercase">
                Signature moments
              </h4>
              <dl className="mt-3 space-y-3 text-sm">
                {data.busiest_day && (
                  <div>
                    <dt className="font-mono text-[10px] tracking-[0.14em] text-slate-500 uppercase">
                      Busiest day
                    </dt>
                    <dd className="mt-0.5 font-semibold text-slate-100">
                      {formatActivityDate(data.busiest_day.date)}
                    </dd>
                    <dd className="text-xs text-slate-400">
                      {data.busiest_day.scrobbles}{" "}
                      {data.busiest_day.scrobbles === 1 ? "listen" : "listens"} ·{" "}
                      {formatMinutes(data.busiest_day.minutes)}
                    </dd>
                  </div>
                )}
                {data.top_hour && (
                  <div>
                    <dt className="font-mono text-[10px] tracking-[0.14em] text-slate-500 uppercase">
                      Peak hour
                    </dt>
                    <dd className="mt-0.5 font-semibold text-slate-100">
                      {formatWrappedHour(data.top_hour.hour)}
                    </dd>
                    <dd className="text-xs text-slate-400">
                      {data.top_hour.scrobbles}{" "}
                      {data.top_hour.scrobbles === 1 ? "listen" : "listens"}
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="font-mono text-[10px] tracking-[0.14em] text-slate-500 uppercase">
                    Active days
                  </dt>
                  <dd className="mt-0.5 font-semibold text-slate-100">
                    {data.active_days} {data.active_days === 1 ? "day" : "days"}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          <p className="relative mt-4 font-mono text-[10px] tracking-[0.12em] text-slate-500 uppercase">
            {data.unique_tracks} unique {data.unique_tracks === 1 ? "track" : "tracks"} ·{" "}
            {data.unique_artists} {data.unique_artists === 1 ? "artist" : "artists"}
          </p>
        </article>
      )}
    </section>
  );
}
