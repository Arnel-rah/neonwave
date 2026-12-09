import React from "react";
import {
  ExternalLink,
  Shuffle,
  SkipBack,
  Play,
  Pause,
  SkipForward,
  Repeat,
} from "lucide-react";
import { Track } from "../types/music";

interface PlayerPanelProps {
  currentTrack: Track;
  nextSongs: Track[];
  isPlaying: boolean;
  currentTime: number;
  shuffle: boolean;
  repeatMode: "OFF" | "ALL" | "ONE";
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onSelectTrack: (track: Track) => void;
}

const formatTime = (seconds: number) => {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
};

const WAVE_BARS = [
  22, 42, 28, 58, 82, 48, 36, 70, 92, 55, 32, 50, 76, 65, 42, 28, 46, 66, 38,
  24, 34, 56, 42, 28, 50, 36, 22, 60, 46, 28, 42, 32, 18, 36, 28, 18,
];

export const PlayerPanel: React.FC<PlayerPanelProps> = ({
  currentTrack,
  nextSongs,
  isPlaying,
  currentTime,
  shuffle,
  repeatMode,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onToggleShuffle,
  onCycleRepeat,
  onSelectTrack,
}) => {
  const progressRatio = Math.min(
    1,
    Math.max(0, currentTime / Math.max(1, currentTrack.duration))
  );

  const handleWaveClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    onSeek(Math.round(ratio * currentTrack.duration));
  };

  return (
    <aside
      aria-label="Now playing and queue"
      className="w-76 xl:w-84 shrink-0 bg-transparent px-6 py-6 flex flex-col justify-between overflow-y-auto select-none"
    >
      {/* Bloc Now Playing */}
      <div className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-[13px] font-semibold text-neutral-100">
            Now Playing
          </h2>
          <button
            type="button"
            className="text-neutral-400 hover:text-white transition-colors cursor-pointer"
            aria-label="Expand player"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Pochette carrée */}
        <div className="w-full aspect-square rounded-2xl overflow-hidden bg-[#292929]">
          <img
            src={currentTrack.coverUrl}
            alt={currentTrack.title}
            className="w-full h-full object-cover"
          />
        </div>

        {/* Titre & Artiste centrés */}
        <div className="text-center pt-0.5">
          <h3 className="text-[15px] font-bold text-white truncate">
            {currentTrack.title}
          </h3>
          <p className="text-[11px] text-neutral-400 truncate mt-0.5">
            {currentTrack.artist}
          </p>
        </div>

        {/* Waveform + temps */}
        <div className="space-y-1 pt-0.5">
          <div
            onClick={handleWaveClick}
            role="slider"
            aria-label="Seek track"
            aria-valuemin={0}
            aria-valuemax={currentTrack.duration}
            aria-valuenow={currentTime}
            tabIndex={0}
            className="h-6 flex items-center gap-[2px] cursor-pointer"
          >
            {WAVE_BARS.map((height, idx) => {
              const isPlayed = idx / WAVE_BARS.length <= progressRatio;
              return (
                <span
                  key={idx}
                  style={{ height: `${height}%` }}
                  className={`flex-1 rounded-full transition-colors ${
                    isPlayed ? "bg-[#4ade80]" : "bg-neutral-600/50"
                  }`}
                />
              );
            })}
          </div>

          <div className="flex items-center justify-between text-[9.5px] font-mono text-neutral-500 tabular-nums">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(currentTrack.duration)}</span>
          </div>
        </div>

        {/* Contrôles */}
        <div className="flex items-center justify-between px-3 pt-1">
          <button
            type="button"
            onClick={onToggleShuffle}
            aria-label="Shuffle"
            aria-pressed={shuffle}
            className={`cursor-pointer transition-colors ${
              shuffle ? "text-[#4ade80]" : "text-neutral-400 hover:text-white"
            }`}
          >
            <Shuffle className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous track"
            className="text-neutral-200 hover:text-white transition-colors cursor-pointer"
          >
            <SkipBack className="w-3.5 h-3.5 fill-current" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? "Pause" : "Play"}
            className="w-9 h-9 rounded-lg bg-[#2a2a2a] hover:bg-[#343434] text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            {isPlaying ? (
              <Pause className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onNext}
            aria-label="Next track"
            className="text-neutral-200 hover:text-white transition-colors cursor-pointer"
          >
            <SkipForward className="w-3.5 h-3.5 fill-current" />
          </button>

          <button
            type="button"
            onClick={onCycleRepeat}
            aria-label={`Repeat ${repeatMode}`}
            aria-pressed={repeatMode !== "OFF"}
            className={`relative cursor-pointer transition-colors ${
              repeatMode !== "OFF"
                ? "text-[#4ade80]"
                : "text-neutral-400 hover:text-white"
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
            {repeatMode === "ONE" && (
              <span className="absolute -top-1.5 -right-1.5 text-[9px] font-bold text-[#4ade80]">
                1
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Bloc Next Songs */}
      <div className="pt-5 space-y-2.5">
        <h3 className="text-[12px] font-semibold text-neutral-100">
          Next Songs
        </h3>

        <div className="space-y-2">
          {nextSongs.map((track) => {
            const isCurrent = track.id === currentTrack.id;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => onSelectTrack(track)}
                className={`w-full flex items-center justify-between gap-2.5 p-1 rounded-xl text-left transition-colors cursor-pointer ${
                  isCurrent ? "bg-white/[0.06]" : "hover:bg-white/[0.03]"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={track.coverUrl}
                    alt={track.title}
                    className="w-9 h-9 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p
                      className={`text-[11.5px] font-semibold truncate ${
                        isCurrent ? "text-[#4ade80]" : "text-neutral-100"
                      }`}
                    >
                      {track.title}
                    </p>
                    <p className="text-[10px] text-neutral-500 truncate">
                      {track.artist}
                    </p>
                  </div>
                </div>
                <span className="text-[10.5px] font-mono text-neutral-500 tabular-nums shrink-0">
                  {formatTime(track.duration)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
};