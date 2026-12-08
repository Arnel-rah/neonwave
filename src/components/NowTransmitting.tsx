import React from "react";
import {
  SkipBack,
  Play,
  Pause,
  SkipForward,
  Shuffle,
  Repeat,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Track } from "../types/music";

interface NowTransmittingProps {
  track: Track;
  isPlaying: boolean;
  currentTime: number;
  volume: number; // 0 à 10
  shuffle: boolean;
  repeatMode: "OFF" | "ALL" | "ONE";
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (newTime: number) => void;
  onChangeVolume: (newVol: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
}

const formatTime = (seconds: number) => {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
};

// Hauteurs statiques de base pour reproduire la silhouette de la maquette
const EQUALIZER_BARS = [
  4, 6, 9, 13, 10, 7, 11, 14, 10, 6, 8, 12, 16, 12, 7, 5, 9, 13, 15, 11, 8, 12,
  16, 14, 9, 6, 11, 13, 8, 5, 7, 10, 6, 4, 3,
];

export const NowTransmitting: React.FC<NowTransmittingProps> = ({
  track,
  isPlaying,
  currentTime,
  volume,
  shuffle,
  repeatMode,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onChangeVolume,
  onToggleShuffle,
  onCycleRepeat,
}) => {
  const progressPercent = Math.min(
    100,
    Math.max(0, (currentTime / track.duration) * 100)
  );

  const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickRatio = (e.clientX - rect.left) / rect.width;
    onSeek(Math.round(clickRatio * track.duration));
  };

  return (
    <section className="h-full bg-[#09061a]/90 border-2 border-[#00f0ff] rounded-tl-2xl rounded-tr-2xl rounded-bl-md rounded-br-md shadow-[0_0_15px_rgba(0,240,255,0.18)] p-5 flex flex-col justify-between font-mono select-none">
      {/* En-tête : NOW TRANSMITTING + ligne magenta */}
      <div className="flex items-center gap-3 mb-4">
        <div className="flex items-end gap-[2px] h-4">
          <span className="w-1 h-2 bg-[#ff00aa]" />
          <span className="w-1 h-4 bg-[#ff00aa]" />
          <span className="w-1 h-3 bg-[#ff00aa]" />
          <span className="w-1 h-3.5 bg-[#ff00aa]" />
        </div>
        <span className="text-[#ff00aa] font-bold tracking-[0.2em] text-sm whitespace-nowrap drop-shadow-[0_0_6px_rgba(255,0,170,0.6)]">
          NOW TRANSMITTING
        </span>
        <div className="h-[2px] flex-1 bg-gradient-to-r from-[#ff00aa] to-[#ff00aa]/30 rounded-full shadow-[0_0_8px_#ff00aa]" />
      </div>

      {/* Corps : Pochette + Infos & Égaliseur */}
      <div className="flex flex-col sm:flex-row items-center sm:items-stretch gap-6 my-auto">
        {/* Pochette Album */}
        <div className="w-44 h-44 md:w-52 md:h-52 shrink-0 border-2 border-[#ff00aa] shadow-[0_0_18px_rgba(255,0,170,0.45)] overflow-hidden bg-[#14092a]">
          <img
            src={track.coverUrl}
            alt={track.title}
            className="w-full h-full object-cover"
          />
        </div>

        {/* Détails piste + Spectrogramme */}
        <div className="flex-1 flex flex-col justify-between w-full">
          <div>
            <h2 className="text-2xl md:text-3xl font-bold text-[#00f0ff] tracking-[0.14em] uppercase drop-shadow-[0_0_10px_rgba(0,240,255,0.75)]">
              {track.title}
            </h2>
            <p className="text-base md:text-lg text-[#b05cff] tracking-[0.18em] font-semibold mt-1">
              {track.artist}
            </p>
            <p className="text-xs md:text-sm text-cyan-100/80 tracking-[0.14em] mt-1">
              {track.album} • {track.year}
            </p>
          </div>

          {/* Égaliseur LED segmenté */}
          <div className="flex items-end gap-[3px] h-24 mt-4 pt-2 overflow-hidden">
            {EQUALIZER_BARS.map((height, colIdx) => {
              // Dégradé horizontal Cyan (gauche) -> Violet -> Magenta (droite)
              const isCyan = colIdx < 12;
              const isPurple = colIdx >= 12 && colIdx < 21;
              const colorClass = isCyan
                ? "bg-[#00f0ff] shadow-[0_0_4px_#00f0ff]"
                : isPurple
                ? "bg-[#a855f7] shadow-[0_0_4px_#a855f7]"
                : "bg-[#ff00aa] shadow-[0_0_4px_#ff00aa]";

              return (
                <div
                  key={colIdx}
                  className="flex-1 flex flex-col-reverse gap-[2px]"
                >
                  {Array.from({ length: height }).map((_, segIdx) => (
                    <span
                      key={segIdx}
                      style={{
                        animationDelay: `${(colIdx % 7) * 110}ms`,
                      }}
                      className={`w-full h-[3px] rounded-[1px] ${colorClass} ${
                        isPlaying ? "animate-pulse" : "opacity-60"
                      }`}
                    />
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Barre de progression & Timestamps */}
      <div className="mt-6">
        <div
          onClick={handleProgressClick}
          className="w-full h-2.5 bg-[#191136] border border-[#6b21a8]/70 rounded-full cursor-pointer relative overflow-hidden"
        >
          <div
            style={{ width: `${progressPercent}%` }}
            className="h-full bg-gradient-to-r from-[#ff00aa] to-[#e879f9] shadow-[0_0_12px_#ff00aa] rounded-full transition-all duration-150"
          />
        </div>
        <div className="flex justify-between text-xs md:text-sm text-[#00f0ff] tracking-widest mt-2">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(track.duration)}</span>
        </div>
      </div>

      {/* Contrôles de lecture & Volume */}
      <div className="flex flex-wrap items-center justify-center gap-4 md:gap-6 mt-4 pt-2">
        <button
          onClick={onPrev}
          className="text-[#00f0ff] hover:scale-110 transition-transform cursor-pointer"
          title="Previous track"
        >
          <SkipBack className="w-5 h-5 fill-current" />
        </button>

        <div className="h-7 w-[1px] bg-[#00f0ff]/40" />

        {/* Bouton Play / Pause circulaire Magenta */}
        <button
          onClick={onTogglePlay}
          className="w-12 h-12 rounded-full border-2 border-[#ff00aa] text-[#ff00aa] flex items-center justify-center shadow-[0_0_16px_rgba(255,0,170,0.75)] hover:bg-[#ff00aa]/15 transition-all cursor-pointer"
          title={isPlaying ? "Pause" : "Play"}
        >
          {isPlaying ? (
            <Pause className="w-6 h-6 fill-current" />
          ) : (
            <Play className="w-6 h-6 fill-current ml-0.5" />
          )}
        </button>

        <div className="h-7 w-[1px] bg-[#00f0ff]/40" />

        <button
          onClick={onNext}
          className="text-[#00f0ff] hover:scale-110 transition-transform cursor-pointer"
          title="Next track"
        >
          <SkipForward className="w-5 h-5 fill-current" />
        </button>

        <div className="h-7 w-[1px] bg-[#00f0ff]/40 hidden sm:block" />

        <button
          onClick={onToggleShuffle}
          className={`transition-all cursor-pointer ${
            shuffle
              ? "text-[#00f0ff] drop-shadow-[0_0_6px_#00f0ff]"
              : "text-[#00f0ff]/50 hover:text-[#00f0ff]"
          }`}
          title="Shuffle"
        >
          <Shuffle className="w-5 h-5" />
        </button>

        <button
          onClick={onCycleRepeat}
          className={`transition-all cursor-pointer ${
            repeatMode !== "OFF"
              ? "text-[#ff00aa] drop-shadow-[0_0_6px_#ff00aa]"
              : "text-[#ff00aa]/50 hover:text-[#ff00aa]"
          }`}
          title={`Repeat: ${repeatMode}`}
        >
          <Repeat className="w-5 h-5" />
        </button>

        <div className="h-7 w-[1px] bg-[#00f0ff]/40 hidden sm:block" />

        {/* Jauge de volume à 10 barres */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => onChangeVolume(volume === 0 ? 7 : 0)}
            className="text-[#00f0ff] cursor-pointer"
          >
            {volume === 0 ? (
              <VolumeX className="w-5 h-5" />
            ) : (
              <Volume2 className="w-5 h-5" />
            )}
          </button>

          <div className="flex items-end gap-0.75 h-5">
            {Array.from({ length: 10 }).map((_, idx) => {
              const level = idx + 1;
              const isActive = level <= volume;
              return (
                <button
                  key={level}
                  onClick={() => onChangeVolume(level)}
                  style={{ height: `${45 + idx * 5.5}%` }}
                  className={`w-1.5 rounded-[1px] transition-all cursor-pointer ${
                    isActive
                      ? "bg-[#00f0ff] shadow-[0_0_6px_#00f0ff]"
                      : "bg-[#2e2359] hover:bg-[#00f0ff]/40"
                  }`}
                  title={`Volume ${level * 10}%`}
                />
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};