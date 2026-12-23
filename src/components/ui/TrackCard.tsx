import type { FC } from "react";
import { Play } from "lucide-react";
import type { Track } from "../../types/music";
import { PlayingBars } from "./PlayingBars";

interface TrackCardProps {
  track: Track;
  isActive: boolean;
  isPlaying: boolean;
  titleText: string;
  subtitleText: string;
  onSelect: (track: Track) => void;
}

export const TrackCard: FC<TrackCardProps> = ({
  track,
  isActive,
  isPlaying,
  titleText,
  subtitleText,
  onSelect,
}) => {
  const showPlaying = isActive && isPlaying;

  return (
    <button
      type="button"
      onClick={() => onSelect(track)}
      aria-label={`Play ${track.title} by ${track.artist}`}
      className="group w-full min-w-0 cursor-pointer rounded-2xl text-left transition-transform duration-200 ease-out focus-visible:outline-none active:scale-[0.96] motion-reduce:transition-none motion-reduce:active:scale-100"
    >
      <div
        className={`relative aspect-square w-full overflow-hidden rounded-2xl bg-[#1c192b] transition-all duration-300 ease-out ${
          isActive
            ? "shadow-[0_0_30px_rgba(56,189,248,0.30)] ring-2 ring-[#38bdf8]"
            : "ring-1 ring-white/8 group-hover:shadow-[0_16px_40px_-12px_rgba(0,0,0,0.8)] group-hover:ring-white/20 group-focus-visible:ring-2 group-focus-visible:ring-[#38bdf8]"
        }`}
      >
        <img
          src={track.coverUrl}
          alt={track.title}
          decoding="async"
          className={`h-full w-full object-cover ${isActive ? "saturate-[1.15]" : ""}`}
        />

        <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/70 via-black/10 to-transparent opacity-80 transition-opacity duration-300 group-hover:opacity-95" />
        <div className="pointer-events-none absolute inset-0 rounded-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]" />

        {!isActive && (
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-12 w-12 translate-y-2 items-center justify-center rounded-full bg-white/95 text-[#12101c] opacity-0 shadow-[0_10px_30px_rgba(0,0,0,0.6)] ring-1 ring-white/40 backdrop-blur transition-all duration-300 ease-out group-hover:translate-y-0 group-hover:opacity-100 motion-reduce:translate-y-0">
              <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden="true" />
            </span>
          </span>
        )}

        {isActive && (
          <span
            className={`absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wider uppercase ring-1 backdrop-blur-md ${
              showPlaying
                ? "bg-[#12101c]/75 text-cyan-200 ring-cyan-400/40"
                : "bg-[#12101c]/70 text-slate-300 ring-white/15"
            }`}
          >
            {showPlaying && <PlayingBars className="h-3" />}
            {showPlaying ? "Playing" : "Paused"}
          </span>
        )}
      </div>

      <p
        className={`mt-2.5 truncate text-[15px] font-semibold transition-colors duration-200 ${
          isActive ? "text-[#38bdf8]" : "text-slate-100 group-hover:text-white"
        }`}
      >
        {titleText}
      </p>
      <p className="mt-0.5 truncate text-xs text-slate-400 transition-colors duration-200 group-hover:text-slate-300">
        {subtitleText}
      </p>
    </button>
  );
};
