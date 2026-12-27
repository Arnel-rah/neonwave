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
      <div
        className={`cyber-scanlines bg-subtle relative aspect-square w-full overflow-hidden border-2 transition-all duration-200 ${
          isActive
            ? "border-accent shadow-[0_0_26px_rgba(0,240,255,0.28)]"
            : "border-line group-hover:border-magenta group-hover:shadow-[0_0_24px_rgba(255,43,214,0.22)]"
        }`}
      >
        <img
          src={track.coverUrl}
          alt={track.title}
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />

        {isActive && (
          <span
            aria-hidden="true"
            className="via-magenta to-accent from-accent absolute inset-x-0 top-0 h-0.5 bg-linear-to-r"
          />
        )}

        {!isActive && (
          <span className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition-colors duration-200 group-hover:bg-[#070311]/55 group-hover:opacity-100 group-focus-visible:bg-[#070311]/55 group-focus-visible:opacity-100">
            <span className="cyber-cut bg-accent border-accent flex h-10 w-10 translate-y-1 items-center justify-center border text-[#041116] shadow-[0_0_20px_rgba(0,240,255,0.55)] transition-transform duration-200 group-hover:translate-y-0">
              <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />
            </span>
          </span>
        )}

        {isActive && (
          <span className="cyber-cut bg-accent border-accent absolute bottom-2 left-2 flex h-8 w-8 items-center justify-center border text-[#041116] shadow-[0_0_18px_rgba(0,240,255,0.5)]">
            {showPlaying ? (
              <PlayingBars className="h-3" />
            ) : (
              <Play className="ml-0.5 h-3 w-3 fill-current" aria-hidden="true" />
            )}
          </span>
        )}
      </div>

      <p
        className={`font-display mt-2.5 truncate text-sm font-bold tracking-[0.04em] uppercase transition-colors duration-200 ${
          isActive ? "neon-cyan" : "text-ink group-hover:text-magenta"
        }`}
      >
        {titleText}
      </p>
      <p className="text-muted group-hover:text-ink-2 mt-0.5 truncate font-mono text-[10px] tracking-wider uppercase transition-colors duration-200">
        {subtitleText}
      </p>
    </button>
  );
};
