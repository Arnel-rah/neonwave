import type { FC } from "react";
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
      className="group w-full min-w-0 cursor-pointer rounded-2xl text-left transition-transform duration-150 ease-out focus-visible:outline-none active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100"
    >
      <div
        className={`relative aspect-square w-full overflow-hidden rounded-2xl bg-[#1c192b] ring-1 ring-white/5 ${
          isActive
            ? "shadow-[0_0_24px_rgba(56,189,248,0.28)] ring-2 ring-[#38bdf8]"
            : "group-focus-visible:ring-2 group-focus-visible:ring-[#38bdf8]"
        }`}
      >
        <img
          src={track.coverUrl}
          alt={track.title}
          decoding="async"
          className="h-full w-full object-cover"
        />
        {isActive && (
          <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#12101c]/80 px-2 py-1 font-mono text-[10px] font-semibold tracking-wider text-cyan-200 uppercase ring-1 ring-cyan-400/35 backdrop-blur-sm">
            {showPlaying ? (
              <PlayingBars className="h-3" />
            ) : (
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-300" />
            )}
            {showPlaying ? "Playing" : "Paused"}
          </span>
        )}
      </div>
      <p
        className={`mt-2.5 truncate text-[15px] font-semibold ${
          isActive ? "text-[#38bdf8]" : "text-slate-100"
        }`}
      >
        {titleText}
      </p>
      <p className="mt-0.5 truncate text-xs text-slate-400">{subtitleText}</p>
    </button>
  );
};
