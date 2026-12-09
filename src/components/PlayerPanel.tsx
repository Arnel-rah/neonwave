import type { FC, KeyboardEvent, MouseEvent } from "react";
import {
  Shuffle,
  SkipBack,
  Play,
  Pause,
  SkipForward,
  Repeat,
} from "lucide-react";
import type { Track } from "../types/music";

type RepeatMode = "OFF" | "ALL" | "ONE";

interface PlayerPanelProps {
  currentTrack: Track;
  nextSongs: Track[];
  isPlaying: boolean;
  currentTime: number;
  shuffle: boolean;
  repeatMode: RepeatMode;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onSelectTrack: (track: Track) => void;
}

const WAVE_BARS = [
  24, 44, 30, 60, 84, 50, 38, 72, 94, 58, 34, 52, 78, 66, 44, 30, 48, 68, 40,
  26, 36, 58, 44, 30, 52, 38, 24, 62, 48, 30, 44, 34, 20, 38, 30, 20,
];

function formatDuration(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safeSeconds / 60);
  const remainingSeconds = safeSeconds % 60;
  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

interface WaveformScrubberProps {
  currentTime: number;
  duration: number;
  onSeek: (time: number) => void;
}

const WaveformScrubber: FC<WaveformScrubberProps> = ({
  currentTime,
  duration,
  onSeek,
}) => {
  const safeDuration = Math.max(1, Math.floor(duration));
  const safeCurrentTime = clamp(Math.floor(currentTime), 0, safeDuration);
  const progressRatio = safeCurrentTime / safeDuration;

  const handleClick = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width === 0) return;

    const ratio = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    onSeek(Math.round(ratio * safeDuration));
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    let nextTime: number;

    switch (e.key) {
      case "ArrowRight":
        nextTime = safeCurrentTime + 5;
        break;
      case "ArrowLeft":
        nextTime = safeCurrentTime - 5;
        break;
      case "Home":
        nextTime = 0;
        break;
      case "End":
        nextTime = safeDuration;
        break;
      default:
        return;
    }

    e.preventDefault();
    onSeek(clamp(nextTime, 0, safeDuration));
  };

  return (
    <div className="space-y-1.5 pt-1">
      <div
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        role="slider"
        tabIndex={0}
        aria-label="Seek track position"
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={safeDuration}
        aria-valuenow={safeCurrentTime}
        aria-valuetext={`${formatDuration(safeCurrentTime)} of ${formatDuration(safeDuration)}`}
        className="h-6 flex items-center gap-[2px] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4ade80]"
      >
        {WAVE_BARS.map((height, idx) => {
          const barRatio = idx / WAVE_BARS.length;
          const isPlayed = barRatio <= progressRatio;

          return (
            <span
              key={idx}
              style={{ height: `${height}%` }}
              className={`flex-1 rounded-full transition-colors duration-150 ${
                isPlayed ? "bg-[#4ade80]" : "bg-neutral-600/50"
              }`}
            />
          );
        })}
      </div>

      <div className="flex items-center justify-between text-[10px] font-mono text-neutral-500 tabular-nums">
        <span>{formatDuration(currentTime)}</span>
        <span>{formatDuration(safeDuration)}</span>
      </div>
    </div>
  );
};

interface TransportControlsProps {
  isPlaying: boolean;
  shuffle: boolean;
  repeatMode: "OFF" | "ALL" | "ONE";
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
}

const TransportControls: FC<TransportControlsProps> = ({
  isPlaying,
  shuffle,
  repeatMode,
  onTogglePlay,
  onPrev,
  onNext,
  onToggleShuffle,
  onCycleRepeat,
}) => {
  return (
    <div className="flex items-center justify-between px-4 pt-1">
      <button
        type="button"
        onClick={onToggleShuffle}
        aria-label="Toggle shuffle"
        aria-pressed={shuffle}
        className={`p-1 transition-colors cursor-pointer ${
          shuffle ? "text-[#4ade80]" : "text-neutral-400 hover:text-neutral-200"
        }`}
      >
        <Shuffle className="w-3.5 h-3.5" />
      </button>

      <button
        type="button"
        onClick={onPrev}
        aria-label="Previous track"
        className="p-1 text-neutral-200 hover:text-white transition-colors cursor-pointer"
      >
        <SkipBack className="w-3.5 h-3.5 fill-current" />
      </button>

      <button
        type="button"
        onClick={onTogglePlay}
        aria-label={isPlaying ? "Pause track" : "Play track"}
        className="w-8 h-8 rounded-lg bg-[#2a2a2a] hover:bg-[#333333] text-white flex items-center justify-center transition-colors cursor-pointer"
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
        className="p-1 text-neutral-200 hover:text-white transition-colors cursor-pointer"
      >
        <SkipForward className="w-3.5 h-3.5 fill-current" />
      </button>

      <button
        type="button"
        onClick={onCycleRepeat}
        aria-label={`Repeat mode: ${repeatMode.toLowerCase()}`}
        aria-pressed={repeatMode !== "OFF"}
        className={`relative p-1 transition-colors cursor-pointer ${
          repeatMode !== "OFF"
            ? "text-[#4ade80]"
            : "text-neutral-400 hover:text-neutral-200"
        }`}
      >
        <Repeat className="w-3.5 h-3.5" />
        {repeatMode === "ONE" && (
          <span className="absolute -top-1 -right-1 text-[9px] font-bold leading-none text-[#4ade80]">
            1
          </span>
        )}
      </button>
    </div>
  );
};

interface NextSongsListProps {
  tracks: Track[];
  currentTrackId: string;
  onSelectTrack: (track: Track) => void;
}

const NextSongsList: FC<NextSongsListProps> = ({
  tracks,
  currentTrackId,
  onSelectTrack,
}) => {
  return (
    <section aria-label="Next songs" className="pt-5 space-y-3">
      <h3 className="text-[12.5px] font-semibold text-neutral-100">
        Next Songs
      </h3>

      <div className="space-y-2.5">
        {tracks.map((track) => {
          const isCurrent = track.id === currentTrackId;

          return (
            <button
              key={track.id}
              type="button"
              onClick={() => onSelectTrack(track)}
              className={`w-full flex items-center justify-between gap-3 py-1 px-1.5 rounded-xl text-left transition-colors cursor-pointer ${
                isCurrent ? "bg-white/[0.05]" : "hover:bg-white/[0.03]"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={track.coverUrl}
                  alt={track.title}
                  className="w-10 h-10 rounded-lg object-cover bg-[#292929] shrink-0"
                />
                <div className="min-w-0">
                  <p
                    className={`text-[11.5px] font-semibold truncate leading-snug ${
                      isCurrent ? "text-[#4ade80]" : "text-neutral-100"
                    }`}
                  >
                    {track.title}
                  </p>
                  <p className="text-[10.5px] text-neutral-500 truncate leading-snug">
                    {track.artist}
                  </p>
                </div>
              </div>

              <span className="text-[10.5px] font-mono text-neutral-500 tabular-nums shrink-0">
                {formatDuration(track.duration)}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};

export const PlayerPanel: FC<PlayerPanelProps> = ({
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
  return (
    <aside
      aria-label="Now playing and queue"
      className="w-76 xl:w-84 shrink-0 bg-transparent px-6 py-6 flex flex-col justify-between overflow-y-auto select-none font-sans"
    >
      <div className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-[13px] font-semibold text-neutral-100">
            Now Playing
          </h2>
        </div>

        <div className="px-2">
          <div className="aspect-square w-full rounded-2xl overflow-hidden bg-[#292929]">
            <img
              src={currentTrack.coverUrl}
              alt={currentTrack.title}
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        <div className="text-center pt-0.5">
          <h3 className="text-[15px] font-bold text-white truncate">
            {currentTrack.title}
          </h3>
          <p className="text-[11px] text-neutral-400 truncate mt-0.5">
            {currentTrack.artist}
          </p>
        </div>

        <WaveformScrubber
          currentTime={currentTime}
          duration={currentTrack.duration}
          onSeek={onSeek}
        />

        <TransportControls
          isPlaying={isPlaying}
          shuffle={shuffle}
          repeatMode={repeatMode}
          onTogglePlay={onTogglePlay}
          onPrev={onPrev}
          onNext={onNext}
          onToggleShuffle={onToggleShuffle}
          onCycleRepeat={onCycleRepeat}
        />
      </div>

      <NextSongsList
        tracks={nextSongs}
        currentTrackId={currentTrack.id}
        onSelectTrack={onSelectTrack}
      />
    </aside>
  );
};