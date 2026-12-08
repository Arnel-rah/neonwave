import React from "react";
import { X, Play, Volume2 } from "lucide-react";
import { Track } from "../types/music";

interface QueueDrawerProps {
  tracks: Track[];
  currentTrack: Track;
  isPlaying: boolean;
  onSelectTrack: (track: Track) => void;
  onClose: () => void;
}

const formatDuration = (sec: number) => {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
};

export const QueueDrawer: React.FC<QueueDrawerProps> = ({
  tracks,
  currentTrack,
  isPlaying,
  onSelectTrack,
  onClose,
}) => {
  return (
    <aside className="queue-drawer w-80 shrink-0 bg-[#090516] border-l border-[#00f0ff]/20 flex flex-col p-4 select-none">
      <div className="flex items-center justify-between pb-3 border-b border-white/10">
        <h3 className="text-sm font-bold tracking-wider text-white uppercase">
          File d'attente
        </h3>
        <button
          onClick={onClose}
          className="p-1 rounded-lg text-cyan-200/50 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* En cours de lecture */}
      <div className="mt-4">
        <p className="text-[11px] font-semibold tracking-wider text-[#ff00aa] uppercase mb-2">
          En cours
        </p>
        <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#ff00aa]/15 border border-[#ff00aa]/40">
          <img
            src={currentTrack.coverUrl}
            alt={currentTrack.title}
            className="w-11 h-11 rounded-lg object-cover"
          />
          <div className="flex-1 truncate">
            <p className="text-xs font-bold text-[#00f0ff] truncate">
              {currentTrack.title}
            </p>
            <p className="text-[11px] text-cyan-200/70 truncate">
              {currentTrack.artist}
            </p>
          </div>
          {isPlaying && (
            <Volume2 className="w-4 h-4 text-[#ff00aa] animate-pulse shrink-0" />
          )}
        </div>
      </div>

      {/* Titres suivants */}
      <div className="mt-5 flex-1 overflow-y-auto">
        <p className="text-[11px] font-semibold tracking-wider text-cyan-200/50 uppercase mb-2">
          À suivre
        </p>
        <div className="space-y-1">
          {tracks.map((track) => {
            const isCurrent = track.id === currentTrack.id;
            return (
              <button
                key={track.id}
                onClick={() => onSelectTrack(track)}
                className={`w-full flex items-center justify-between p-2 rounded-xl text-left transition-colors cursor-pointer group ${
                  isCurrent
                    ? "is-current bg-white/10 text-white"
                    : "hover:bg-white/5 text-cyan-100/80"
                }`}
              >
                <div className="flex items-center gap-2.5 truncate">
                  <div className="relative w-9 h-9 rounded-md overflow-hidden shrink-0">
                    <img
                      src={track.coverUrl}
                      alt={track.title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-black/50 hidden group-hover:flex items-center justify-center">
                      <Play className="w-3.5 h-3.5 text-[#00f0ff] fill-current" />
                    </div>
                  </div>
                  <div className="truncate">
                    <p
                      className={`text-xs font-medium truncate ${
                        isCurrent ? "text-[#00f0ff]" : "text-white"
                      }`}
                    >
                      {track.title}
                    </p>
                    <p className="text-[11px] text-cyan-200/50 truncate">
                      {track.artist}
                    </p>
                  </div>
                </div>
                <span className="text-[11px] text-cyan-200/50 ml-2 tabular-nums">
                  {formatDuration(track.duration)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
};