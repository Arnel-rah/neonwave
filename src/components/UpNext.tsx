import React from "react";
import { List, Play } from "lucide-react";
import { Track } from "../types/music";

interface UpNextProps {
  tracks: Track[];
  currentTrackId: string;
  onSelectTrack: (track: Track) => void;
}

const formatDuration = (seconds: number) => {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, "0")}`;
};

export const UpNext: React.FC<UpNextProps> = ({
  tracks,
  currentTrackId,
  onSelectTrack,
}) => {
  return (
    <aside className="h-full bg-[#09061a]/90 border-2 border-[#00f0ff] rounded-tl-2xl rounded-tr-2xl rounded-bl-md rounded-br-md shadow-[0_0_15px_rgba(0,240,255,0.18)] p-4 flex flex-col font-mono select-none">
      {/* En-tête UP NEXT */}
      <div className="flex items-center gap-2.5 text-[#00f0ff] font-bold tracking-[0.2em] text-sm px-2 pb-4">
        <List className="w-4 h-4" />
        <span>UP NEXT</span>
      </div>

      {/* Liste des pistes */}
      <ul className="flex flex-col gap-1 overflow-y-auto">
        {tracks.map((track) => {
          const isCurrent = track.id === currentTrackId;
          return (
            <li key={track.id}>
              <button
                onClick={() => onSelectTrack(track)}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded text-xs md:text-sm transition-all cursor-pointer ${
                  isCurrent
                    ? "bg-gradient-to-r from-[#581c87] via-[#701a75] to-[#4c1d95] border-y border-[#ff00aa]/70 text-white font-semibold shadow-[0_0_12px_rgba(255,0,170,0.35)]"
                    : "text-cyan-100/80 hover:bg-[#00f0ff]/10"
                }`}
              >
                <div className="flex items-center gap-2.5 truncate">
                  <span
                    className={`flex items-center gap-1 font-bold ${
                      isCurrent ? "text-[#ff00aa]" : "text-[#00f0ff]"
                    }`}
                  >
                    {isCurrent && <Play className="w-3 h-3 fill-current" />}
                    {track.number}
                  </span>
                  <span className="truncate">{track.title}</span>
                </div>

                <span
                  className={`ml-2 shrink-0 ${
                    isCurrent ? "text-fuchsia-200" : "text-cyan-200/70"
                  }`}
                >
                  {formatDuration(track.duration)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
};