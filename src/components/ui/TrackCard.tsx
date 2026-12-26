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
      className="group w-full min-w-0 cursor-pointer text-left focus-visible:outline-none"
    >
      <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-[#1c192b]">
        <img
          src={track.coverUrl}
          alt={track.title}
          decoding="async"
          className={`h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100 ${
            isActive ? "saturate-[1.1]" : ""
          }`}
        />

        {!isActive && (
          <span className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition-colors duration-200 group-hover:bg-black/25 group-hover:opacity-100 group-focus-visible:bg-black/25 group-focus-visible:opacity-100">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#12101c]">
              <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />
            </span>
          </span>
        )}

        {isActive && (
          <span className="absolute bottom-2 left-2 flex h-7 w-7 items-center justify-center rounded-full bg-[#12101c]/85 text-[#38bdf8]">
            {showPlaying ? (
              <PlayingBars className="h-3" />
            ) : (
              <Play className="ml-0.5 h-3 w-3 fill-current" aria-hidden="true" />
            )}
          </span>
        )}
      </div>

      <p
        className={`mt-2.5 truncate text-sm font-medium transition-colors duration-200 ${
          isActive ? "text-[#38bdf8]" : "text-slate-100 group-hover:text-white"
        }`}
      >
        {titleText}
      </p>
      <p className="mt-0.5 truncate text-xs text-slate-500 transition-colors duration-200 group-hover:text-slate-400">
        {subtitleText}
      </p>
    </button>
  );
};
