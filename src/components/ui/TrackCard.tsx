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
      <div className="bg-subtle ring-line-soft relative aspect-square w-full overflow-hidden rounded-lg ring-1">
        <img
          src={track.coverUrl}
          alt={track.title}
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />

        {!isActive && (
          <span className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition-colors duration-200 group-hover:bg-black/20 group-hover:opacity-100 group-focus-visible:bg-black/20 group-focus-visible:opacity-100">
            <span className="bg-surface text-ink flex h-10 w-10 items-center justify-center rounded-full shadow-sm">
              <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />
            </span>
          </span>
        )}

        {isActive && (
          <span className="bg-surface text-accent absolute bottom-2 left-2 flex h-7 w-7 items-center justify-center rounded-full shadow-sm">
            {showPlaying ? (
              <PlayingBars className="h-3" />
            ) : (
              <Play className="ml-0.5 h-3 w-3 fill-current" aria-hidden="true" />
            )}
          </span>
        )}
      </div>

      <p
        className={`mt-2.5 truncate text-sm font-semibold transition-colors duration-200 ${
          isActive ? "text-accent" : "text-ink group-hover:text-ink"
        }`}
      >
        {titleText}
      </p>
      <p className="text-muted group-hover:text-ink-2 mt-0.5 truncate text-xs transition-colors duration-200">
        {subtitleText}
      </p>
    </button>
  );
};
