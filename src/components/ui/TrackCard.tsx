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
      className="w-full min-w-0 cursor-pointer text-left focus:outline-none"
    >
      <div
        className={`aspect-square w-full overflow-hidden rounded-2xl bg-[#1c192b] ${
          isActive ? "shadow-[0_0_20px_rgba(56,189,248,0.22)] ring-2 ring-[#38bdf8]" : ""
        }`}
      >
        <img src={track.coverUrl} alt={track.title} className="h-full w-full object-cover" />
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
