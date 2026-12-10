import { useState } from "react";
import type { FC, KeyboardEvent, MouseEvent } from "react";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  type Variants,
} from "framer-motion";
import {
  Shuffle,
  SkipBack,
  Play,
  Pause,
  SkipForward,
  Repeat,
} from "lucide-react";
import type { RepeatMode, Track } from "../types/music";
import { IconButton } from "./ui/IconButton";

interface PlayerPanelProps {
  currentTrack: Track;
  nextSongs: Track[];
  isPlaying: boolean;
  currentTime: number;
  duration?: number;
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

const SPRING = { type: "spring", stiffness: 380, damping: 28 } as const;

const container: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07, delayChildren: 0.05 } },
};

const item: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 260, damping: 26 },
  },
};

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
  isPlaying: boolean;
  onSeek: (time: number) => void;
}

const WaveformScrubber: FC<WaveformScrubberProps> = ({
  currentTime,
  duration,
  isPlaying,
  onSeek,
}) => {
  const [hoverRatio, setHoverRatio] = useState<number | null>(null);

  const safeDuration = Math.max(1, Math.floor(duration));
  const safeCurrentTime = clamp(Math.floor(currentTime), 0, safeDuration);
  const progressRatio = safeCurrentTime / safeDuration;
  const playheadIdx = Math.floor(progressRatio * WAVE_BARS.length);

  const getRatio = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width === 0) return null;
    return clamp((e.clientX - rect.left) / rect.width, 0, 1);
  };

  const handleClick = (e: MouseEvent<HTMLDivElement>) => {
    const ratio = getRatio(e);
    if (ratio === null) return;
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
    <div className="space-y-2">
      <div
        onClick={handleClick}
        onMouseMove={(e) => setHoverRatio(getRatio(e))}
        onMouseLeave={() => setHoverRatio(null)}
        onKeyDown={handleKeyDown}
        role="slider"
        tabIndex={0}
        aria-label="Seek track position"
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={safeDuration}
        aria-valuenow={safeCurrentTime}
        aria-valuetext={`${formatDuration(safeCurrentTime)} of ${formatDuration(safeDuration)}`}
        className="h-8 flex items-center gap-[3px] cursor-pointer rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]/70 [@media(max-height:600px)]:h-5"
      >
        {WAVE_BARS.map((height, idx) => {
          const barRatio = idx / WAVE_BARS.length;
          const isPlayed = barRatio <= progressRatio;
          const isPreview =
            hoverRatio !== null && !isPlayed && barRatio <= hoverRatio;
          const isNearPlayhead = Math.abs(idx - playheadIdx) <= 2;
          const shouldPulse = isPlaying && isNearPlayhead;

          return (
            <motion.span
              key={idx}
              style={{ height: `${height}%`, originY: 0.5 }}
              initial={{ scaleY: 0, opacity: 0 }}
              animate={{
                scaleY: shouldPulse ? [1, 1.3, 1] : 1,
                opacity: 1,
              }}
              transition={
                shouldPulse
                  ? {
                      duration: 0.7,
                      repeat: Infinity,
                      ease: "easeInOut",
                      delay: Math.abs(idx - playheadIdx) * 0.08,
                    }
                  : { ...SPRING, delay: idx * 0.012 }
              }
              whileHover={{ scaleY: 1.12 }}
              className={`flex-1 rounded-full transition-colors duration-200 ${
                isPlayed
                  ? "bg-linear-to-t from-[#0284c7] to-[#38bdf8] shadow-[0_0_8px_rgba(56,189,248,0.35)]"
                  : isPreview
                    ? "bg-[#38bdf8]/40"
                    : "bg-slate-400/15"
              }`}
            />
          );
        })}
      </div>

      <div className="flex items-center justify-between text-xs font-medium font-mono text-slate-500 tabular-nums">
        <span className="text-[#38bdf8]">{formatDuration(currentTime)}</span>
        <span>{formatDuration(safeDuration)}</span>
      </div>
    </div>
  );
};

interface TransportControlsProps {
  isPlaying: boolean;
  shuffle: boolean;
  repeatMode: RepeatMode;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
}

const tap = { scale: 0.88 };

const SKIP_BUTTON_CLASS =
  "w-10 h-10 rounded-xl flex items-center justify-center bg-[#1c192b] text-slate-300 shadow-[inset_0_1px_rgba(255,255,255,0.06)] transition-all duration-150 hover:bg-[#26223b] hover:text-[#38bdf8] hover:shadow-[0_0_14px_rgba(56,189,248,0.14)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]/70";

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
    <div className="flex items-center justify-between">
      <motion.div whileTap={tap} transition={SPRING}>
        <IconButton
          active={shuffle}
          aria-label="Toggle shuffle"
          className="p-2"
          onClick={onToggleShuffle}
        >
          <Shuffle className="w-4 h-4" />
        </IconButton>
      </motion.div>

      <div className="flex items-center gap-2.5">
        <motion.button
          type="button"
          aria-label="Previous track"
          onClick={onPrev}
          whileTap={{ scale: 0.9, x: -2 }}
          transition={SPRING}
          className={SKIP_BUTTON_CLASS}
        >
          <SkipBack className="w-4 h-4 fill-current" />
        </motion.button>

        <motion.button
          type="button"
          aria-label={isPlaying ? "Pause track" : "Play track"}
          onClick={onTogglePlay}
          whileTap={{ scale: 0.92 }}
          transition={SPRING}
          className={`relative w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e879f9] ${
            isPlaying
              ? "bg-linear-to-br from-[#38bdf8] to-[#0284c7] text-[#07131f] shadow-[0_0_24px_rgba(56,189,248,0.35),inset_0_1px_rgba(255,255,255,0.45)]"
              : "bg-[#221d36] hover:bg-[#2b2444] text-[#e879f9] shadow-[0_0_18px_rgba(232,121,249,0.16),inset_0_1px_rgba(232,121,249,0.22)]"
          }`}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={isPlaying ? "pause" : "play"}
              initial={{ scale: 0.4, opacity: 0, rotate: -45 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              exit={{ scale: 0.4, opacity: 0, rotate: 45 }}
              transition={{ duration: 0.15 }}
              className="relative flex"
            >
              {isPlaying ? (
                <Pause className="w-5 h-5 fill-current" />
              ) : (
                <Play className="w-5 h-5 fill-current ml-0.5" />
              )}
            </motion.span>
          </AnimatePresence>
        </motion.button>

        <motion.button
          type="button"
          aria-label="Next track"
          onClick={onNext}
          whileTap={{ scale: 0.9, x: 2 }}
          transition={SPRING}
          className={SKIP_BUTTON_CLASS}
        >
          <SkipForward className="w-4 h-4 fill-current" />
        </motion.button>
      </div>

      <motion.div whileTap={tap} transition={SPRING}>
        <IconButton
          active={repeatMode !== "OFF"}
          aria-label={`Repeat mode: ${repeatMode.toLowerCase()}`}
          className="relative p-2"
          onClick={onCycleRepeat}
        >
          <Repeat className="w-4 h-4" />
          <AnimatePresence>
            {repeatMode === "ONE" && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0 }}
                transition={SPRING}
                className="absolute top-0.5 right-0.5 flex items-center justify-center w-4 h-4 rounded-full bg-[#38bdf8] text-[10px] font-bold leading-none text-[#07131f]"
              >
                1
              </motion.span>
            )}
          </AnimatePresence>
        </IconButton>
      </motion.div>
    </div>
  );
};

const EqualizerIcon: FC = () => (
  <span aria-hidden="true" className="flex items-end gap-[2px] h-3.5 shrink-0">
    {[0, 1, 2].map((i) => (
      <motion.span
        key={i}
        className="w-[3px] rounded-full bg-[#38bdf8]"
        style={{ height: "100%", originY: 1 }}
        animate={{ scaleY: [0.3, 1, 0.5, 0.9, 0.3] }}
        transition={{
          duration: 0.9,
          repeat: Infinity,
          ease: "easeInOut",
          delay: i * 0.15,
        }}
      />
    ))}
  </span>
);

interface NextSongsListProps {
  tracks: Track[];
  currentTrackId: string;
  isPlaying: boolean;
  onSelectTrack: (track: Track) => void;
}

const NextSongsList: FC<NextSongsListProps> = ({
  tracks,
  currentTrackId,
  isPlaying,
  onSelectTrack,
}) => {
  return (
    <section aria-label="Next songs" className="min-h-0 space-y-3 [@media(max-height:600px)]:space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="text-[15px] font-semibold text-slate-100">Next Songs</h3>
          <span className="text-[11px] font-mono tracking-[0.18em] text-[#e879f9]/85 uppercase">
            // QUEUE
          </span>
        </div>
        <span className="text-xs font-mono font-medium text-slate-500 tabular-nums">
          0{tracks.length}
        </span>
      </div>

      <motion.div layout className="space-y-1">
        <AnimatePresence initial={false} mode="popLayout">
          {tracks.map((track, idx) => {
            const isCurrent = track.id === currentTrackId;

            return (
              <motion.button
                key={track.id}
                layout
                type="button"
                onClick={() => onSelectTrack(track)}
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ ...SPRING, delay: idx * 0.04 }}
                whileTap={{ scale: 0.98 }}
                className={`w-full flex items-center justify-between gap-2.5 p-1.5 rounded-xl text-left transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]/60 [@media(max-height:600px)]:p-1 ${
                  isCurrent
                    ? "bg-[#1c192b]/95 shadow-[inset_2px_0_0_#38bdf8]"
                    : "hover:bg-[#1c192b]/50"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-4 text-[11px] font-mono tabular-nums shrink-0 ${
                      isCurrent ? "text-[#38bdf8]" : "text-slate-600"
                    }`}
                  >
                    {String(idx + 1).padStart(2, "0")}
                  </span>

                  <div className="w-9 h-9 shrink-0 rounded-lg overflow-hidden bg-[#1c192b] [@media(max-height:600px)]:w-6 [@media(max-height:600px)]:h-6">
                    <img
                      src={track.coverUrl}
                      alt={track.title}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="min-w-0">
                    <p
                      className={`text-sm font-semibold truncate leading-snug [@media(max-height:600px)]:text-xs ${
                        isCurrent ? "text-[#38bdf8]" : "text-slate-100"
                      }`}
                    >
                      {track.title}
                    </p>
                    <p className="text-xs text-slate-400 truncate leading-snug [@media(max-height:600px)]:text-[11px]">
                      {track.artist}
                    </p>
                  </div>
                </div>

                {isCurrent && isPlaying ? (
                  <EqualizerIcon />
                ) : (
                  <span className="text-xs font-mono text-slate-500 tabular-nums shrink-0 [@media(max-height:600px)]:text-[11px]">
                    {formatDuration(track.duration)}
                  </span>
                )}
              </motion.button>
            );
          })}
        </AnimatePresence>
      </motion.div>
    </section>
  );
};

export const PlayerPanel: FC<PlayerPanelProps> = ({
  currentTrack,
  nextSongs,
  isPlaying,
  currentTime,
  duration,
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
  const effectiveDuration = duration ?? currentTrack.duration;

  return (
    <MotionConfig reducedMotion="user">
      <motion.aside
        aria-label="Now playing and queue"
        variants={container}
        initial="hidden"
        animate="show"
        className="h-full min-h-0 w-76 xl:w-84 shrink-0 bg-transparent px-6 py-6 flex flex-col gap-5 overflow-hidden select-none font-sans [@media(max-height:600px)]:gap-2 [@media(max-height:600px)]:px-4 [@media(max-height:600px)]:py-3"
      >
        <div className="shrink-0 space-y-4 [@media(max-height:600px)]:space-y-1.5">
          <motion.div
            variants={item}
            className="flex items-center justify-between"
          >
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-semibold text-slate-100">
                Now Playing
              </h2>
              <span className="text-[11px] font-mono tracking-[0.2em] text-[#38bdf8]/80 uppercase">
                // DECK
              </span>
            </div>
            <motion.span
              aria-hidden="true"
              animate={
                isPlaying
                  ? { opacity: [1, 0.35, 1], scale: [1, 1.3, 1] }
                  : { opacity: 0.4, scale: 1 }
              }
              transition={
                isPlaying
                  ? { duration: 1.4, repeat: Infinity, ease: "easeInOut" }
                  : { duration: 0.2 }
              }
              className={`h-1.5 w-1.5 rounded-full ${
                isPlaying
                  ? "bg-[#38bdf8] shadow-[0_0_8px_#38bdf8]"
                  : "bg-slate-600"
              }`}
            />
          </motion.div>

          <motion.div variants={item} className="relative flex justify-center px-1">
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute -inset-1 rounded-3xl blur-2xl transition-opacity duration-500 ${
                isPlaying ? "opacity-40" : "opacity-15"
              }`}
              style={{
                background:
                  "radial-gradient(circle at 25% 25%, rgba(56,189,248,0.42), transparent 60%), radial-gradient(circle at 80% 80%, rgba(232,121,249,0.42), transparent 60%)",
              }}
            />

            <motion.div
              animate={{ scale: isPlaying ? 1 : 0.94 }}
              transition={{ type: "spring", stiffness: 180, damping: 20 }}
              className="relative aspect-square w-full max-w-[min(100%,28vh)] rounded-2xl overflow-hidden bg-[#1c192b] shadow-[0_24px_48px_-16px_rgba(7,6,14,0.9)] [@media(max-height:600px)]:max-w-[16vh]"
            >
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.img
                  key={currentTrack.id}
                  src={currentTrack.coverUrl}
                  alt={currentTrack.title}
                  initial={{ opacity: 0, scale: 1.12 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              </AnimatePresence>

              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-2.5 left-2.5 w-3 h-3 border-t-2 border-l-2 border-[#38bdf8]/75 rounded-tl-xs"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-2.5 right-2.5 w-3 h-3 border-b-2 border-r-2 border-[#e879f9]/75 rounded-br-xs"
              />
            </motion.div>
          </motion.div>

          <motion.div variants={item} className="text-center overflow-hidden">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={currentTrack.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.22 }}
              >
                <h3 className="text-[19px] font-bold tracking-tight text-slate-100 truncate">
                  {currentTrack.title}
                </h3>
                <p className="text-[15px] text-slate-400 truncate mt-0.5">
                  {currentTrack.artist}
                </p>
              </motion.div>
            </AnimatePresence>
          </motion.div>

          <motion.div variants={item}>
            <WaveformScrubber
              currentTime={currentTime}
              duration={effectiveDuration}
              isPlaying={isPlaying}
              onSeek={onSeek}
            />
          </motion.div>

          <motion.div variants={item}>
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
          </motion.div>
        </div>

        <motion.div variants={item}>
          <NextSongsList
            tracks={nextSongs}
            currentTrackId={currentTrack.id}
            isPlaying={isPlaying}
            onSelectTrack={onSelectTrack}
          />
        </motion.div>
      </motion.aside>
    </MotionConfig>
  );
};