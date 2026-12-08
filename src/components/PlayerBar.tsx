import React from "react";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Heart,
  Volume2,
  VolumeX,
  ListMusic,
  Activity,
} from "lucide-react";
import { Track } from "../types/music";

interface PlayerBarProps {
  track: Track;
  isPlaying: boolean;
  isLiked: boolean;
  currentTime: number;
  volume: number; // 0 à 100
  shuffle: boolean;
  repeatMode: "OFF" | "ALL" | "ONE";
  showQueue: boolean;
  onTogglePlay: () => void;
  onToggleLike: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onChangeVolume: (vol: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleQueue: () => void;
}

const formatTime = (sec: number) => {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
};

export const PlayerBar: React.FC<PlayerBarProps> = ({
  track,
  isPlaying,
  isLiked,
  currentTime,
  volume,
  shuffle,
  repeatMode,
  showQueue,
  onTogglePlay,
  onToggleLike,
  onPrev,
  onNext,
  onSeek,
  onChangeVolume,
  onToggleShuffle,
  onCycleRepeat,
  onToggleQueue,
}) => {
  const progress = Math.min(100, (currentTime / track.duration) * 100);

  return (
    <footer className="player-bar h-24 bg-[#090516]/95 backdrop-blur-md border-t border-[#00f0ff]/30 px-6 flex items-center justify-between gap-4 select-none z-20">
      {/* Gauche : Infos Piste + Like */}
      <div className="player-track flex items-center gap-3.5 w-1/4 min-w-[200px]">
        <div className="relative w-14 h-14 rounded-lg overflow-hidden border border-[#ff00aa]/60 shadow-[0_0_12px_rgba(255,0,170,0.3)] shrink-0">
          <img
            src={track.coverUrl}
            alt={track.title}
            className="w-full h-full object-cover"
          />
        </div>
        <div className="truncate">
          <h4 className="text-sm font-semibold text-white truncate hover:text-[#00f0ff] transition-colors cursor-pointer">
            {track.title}
          </h4>
          <p className="text-xs text-cyan-200/60 truncate mt-0.5">
            {track.artist}
          </p>
        </div>
        <button
          onClick={onToggleLike}
          className={`player-like ml-2 transition-transform hover:scale-110 cursor-pointer ${
            isLiked
              ? "is-liked text-[#ff00aa] drop-shadow-[0_0_8px_#ff00aa]"
              : "text-cyan-200/40 hover:text-white"
          }`}
        >
          <Heart className={`w-4 h-4 ${isLiked ? "fill-current" : ""}`} />
        </button>
      </div>

      {/* Centre : Contrôles & Barre de progression */}
      <div className="player-controls flex flex-col items-center max-w-xl w-2/4">
        <div className="flex items-center gap-5 mb-2">
          <button
            onClick={onToggleShuffle}
            className={`player-shuffle cursor-pointer transition-colors ${
              shuffle
                ? "is-active text-[#00f0ff] drop-shadow-[0_0_6px_#00f0ff]"
                : "text-cyan-200/50 hover:text-white"
            }`}
          >
            <Shuffle className="w-4 h-4" />
          </button>

          <button
            onClick={onPrev}
            className="text-cyan-100/80 hover:text-[#00f0ff] transition-colors cursor-pointer"
          >
            <SkipBack className="w-5 h-5 fill-current" />
          </button>

          <button
            onClick={onTogglePlay}
            className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#ff00aa] to-[#00f0ff] text-[#070410] flex items-center justify-center shadow-[0_0_16px_rgba(255,0,170,0.6)] hover:scale-105 transition-transform cursor-pointer"
          >
            {isPlaying ? (
              <Pause className="w-5 h-5 fill-current" />
            ) : (
              <Play className="w-5 h-5 fill-current ml-0.5" />
            )}
          </button>

          <button
            onClick={onNext}
            className="text-cyan-100/80 hover:text-[#00f0ff] transition-colors cursor-pointer"
          >
            <SkipForward className="w-5 h-5 fill-current" />
          </button>

          <button
            onClick={onCycleRepeat}
            className={`player-repeat cursor-pointer transition-colors relative ${
              repeatMode !== "OFF"
                ? "is-active text-[#ff00aa] drop-shadow-[0_0_6px_#ff00aa]"
                : "text-cyan-200/50 hover:text-white"
            }`}
          >
            <Repeat className="w-4 h-4" />
            {repeatMode === "ONE" && (
              <span className="absolute -top-1.5 -right-1.5 text-[9px] font-bold text-[#00f0ff]">
                1
              </span>
            )}
          </button>
        </div>

        {/* Timeline */}
        <div className="w-full flex items-center gap-3 text-[11px] text-cyan-200/60 font-medium">
          <span className="w-9 text-right">{formatTime(currentTime)}</span>
          <div
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = (e.clientX - rect.left) / rect.width;
              onSeek(Math.round(ratio * track.duration));
            }}
            className="flex-1 h-1.5 bg-[#1b1338] rounded-full cursor-pointer group relative"
          >
            <div
              style={{ width: `${progress}%` }}
              className="h-full bg-gradient-to-r from-[#00f0ff] to-[#ff00aa] rounded-full relative"
            >
              <span className="w-3 h-3 rounded-full bg-white shadow-[0_0_8px_#00f0ff] absolute right-0 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
          </div>
          <span className="w-9">{formatTime(track.duration)}</span>
        </div>
      </div>

      {/* Droite : Queue & Volume */}
      <div className="player-extras flex items-center justify-end gap-4 w-1/4 min-w-[180px]">
        <div className="hidden xl:flex items-center gap-1 text-[#00f0ff]/80">
          <Activity className={`w-4 h-4 ${isPlaying ? "animate-pulse" : ""}`} />
          <span className="text-[11px] tracking-wider">320 KBPS</span>
        </div>

        <button
          onClick={onToggleQueue}
          className={`player-queue p-2 rounded-lg transition-colors cursor-pointer ${
            showQueue
              ? "is-active bg-[#00f0ff]/15 text-[#00f0ff]"
              : "text-cyan-200/60 hover:text-white"
          }`}
          title="File d'attente"
          aria-label="Toggle queue"
          aria-pressed={showQueue}
        >
          <ListMusic className="w-4 h-4" />
        </button>

        {/* Volume Slider */}
        <div className="flex items-center gap-2 w-28">
          <button
            onClick={() => onChangeVolume(volume === 0 ? 75 : 0)}
            className="text-cyan-200/70 hover:text-[#00f0ff] cursor-pointer"
          >
            {volume === 0 ? (
              <VolumeX className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>
          <input
            type="range"
            min={0}
            max={100}
            value={volume}
            onChange={(e) => onChangeVolume(Number(e.target.value))}
            className="w-full accent-[#00f0ff] h-1 bg-[#1b1338] rounded-lg cursor-pointer"
          />
        </div>
      </div>
    </footer>
  );
};