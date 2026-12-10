import type { FC } from "react";
import type { Track } from "../../types/music";

interface TrackCardProps {
  track: Track;
  isActive: boolean;
  titleText: string;
  subtitleText: string;
  onSelect: (track: Track) => void;
}

export const TrackCard: FC<TrackCardProps> = ({
  track,
  isActive,
  titleText,
  subtitleText,
  onSelect,
}) => {
  return (
    <button
      type="button"
      onClick={() => onSelect(track)}
      className="w-full min-w-0 text-left cursor-pointer focus:outline-none"
    >
      <div
        className={`aspect-square w-full rounded-2xl overflow-hidden bg-[#1c192b] ${
          isActive
            ? "ring-2 ring-[#38bdf8] shadow-[0_0_20px_rgba(56,189,248,0.22)]"
            : ""
        }`}
      >
        <img
          src={track.coverUrl}
          alt={track.title}
          className="w-full h-full object-cover"
        />
      </div>
      <p
        className={`mt-2.5 text-[14px] font-semibold truncate ${
          isActive ? "text-[#38bdf8]" : "text-slate-100"
        }`}
      >
        {titleText}
      </p>
      <p className="text-xs text-slate-400 truncate mt-0.5">{subtitleText}</p>
    </button>
  );
};