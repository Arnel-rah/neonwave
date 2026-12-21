import { useState } from "react";
import type { FC, KeyboardEvent, MouseEvent } from "react";
import { AnimatePresence, MotionConfig, motion, type Variants } from "framer-motion";
import {
  Heart,
  ListPlus,
  Pause,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  X,
} from "lucide-react";
import { useWaveform } from "../hooks/useWaveform";
import { AddToPlaylistMenu } from "../library/AddToPlaylistMenu";
import type { PlaylistSummary } from "../types/library";
import type { RepeatMode, Track } from "../types/music";
import { IconButton } from "./ui/IconButton";
import { PlayingBars } from "./ui/PlayingBars";
import { clamp, formatDuration } from "../utils/player";

interface PlayerPanelProps {
  currentTrack: Track;
  nextSongs: Track[];
  isPlaying: boolean;
  currentTime: number;
  duration?: number;
  audioElement?: HTMLAudioElement | null;
  shuffle: boolean;
  repeatMode: RepeatMode;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onSelectTrack: (track: Track) => void;
  onPlayNext?: (track: Track) => void;
  onEnqueue?: (tracks: Track | Track[]) => void;
  onRemoveQueueItem?: (index: number) => void;
  isFavorite?: boolean;
  favoriteDisabled?: boolean;
  onToggleFavorite?: () => void;
  playlists?: PlaylistSummary[];
  playlistsDisabled?: boolean;
  onAddToPlaylist?: (playlistId: number) => Promise<boolean>;
  onCreatePlaylistWithTrack?: (name: string) => Promise<boolean>;
}

const WAVE_BAR_COUNT = 36;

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

interface WaveformScrubberProps {
  audioElement?: HTMLAudioElement | null;
  trackId: string;
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  onSeek: (time: number) => void;
}

const WaveformScrubber: FC<WaveformScrubberProps> = ({
  audioElement = null,
  trackId,
  currentTime,
  duration,
  isPlaying,
  onSeek,
}) => {
  const [hoverRatio, setHoverRatio] = useState<number | null>(null);
  const { bars, isLive } = useWaveform({
    audioElement,
    isPlaying,
    barCount: WAVE_BAR_COUNT,
    seedKey: trackId,
  });

  const safeDuration = Math.max(1, Math.floor(duration));
  const safeCurrentTime = clamp(Math.floor(currentTime), 0, safeDuration);
  const progressRatio = safeCurrentTime / safeDuration;
  const playheadIdx = Math.floor(progressRatio * bars.length);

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
      <div className="relative">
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
          className="flex h-8 cursor-pointer items-center gap-0.75 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]/70 [@media(max-height:600px)]:h-5"
        >
          {bars.map((height, idx) => {
            const barRatio = idx / bars.length;
            const isPlayed = barRatio <= progressRatio;
            const isPreview = hoverRatio !== null && !isPlayed && barRatio <= hoverRatio;
            const isNearPlayhead = Math.abs(idx - playheadIdx) <= 2;
            const shouldPulse = isPlaying && !isLive && isNearPlayhead;

            return (
              <motion.span
                key={idx}
                style={{ height: `${height}%`, originY: 0.5 }}
                initial={{ scaleY: 0, opacity: 0 }}
                animate={{
                  scaleY: isLive ? 1 : shouldPulse ? [1, 1.3, 1] : 1,
                  opacity: 1,
                }}
                transition={
                  isLive
                    ? { duration: 0.08, ease: "linear" }
                    : shouldPulse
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
        {hoverRatio !== null && (
          <div
            className="pointer-events-none absolute -top-7 z-10 -translate-x-1/2 rounded-md border border-[#38bdf8]/25 bg-[#0f0c1b]/95 px-2 py-0.5 font-mono text-[10px] font-medium text-[#7dd3fc] tabular-nums shadow-[0_4px_12px_rgba(0,0,0,0.45)]"
            style={{ left: `${clamp(hoverRatio * 100, 6, 94)}%` }}
          >
            {formatDuration(Math.round(hoverRatio * safeDuration))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between font-mono text-xs font-medium text-slate-500 tabular-nums">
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
          <Shuffle className="h-4 w-4" />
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
          <SkipBack className="h-4 w-4 fill-current" />
        </motion.button>

        <motion.button
          type="button"
          aria-label={isPlaying ? "Pause track" : "Play track"}
          onClick={onTogglePlay}
          whileTap={{ scale: 0.92 }}
          transition={SPRING}
          className={`relative flex h-12 w-12 cursor-pointer items-center justify-center rounded-2xl transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e879f9] ${
            isPlaying
              ? "bg-linear-to-br from-[#38bdf8] to-[#0284c7] text-[#07131f] shadow-[0_0_24px_rgba(56,189,248,0.35),inset_0_1px_rgba(255,255,255,0.45)]"
              : "bg-[#221d36] text-[#e879f9] shadow-[0_0_18px_rgba(232,121,249,0.16),inset_0_1px_rgba(232,121,249,0.22)] hover:bg-[#2b2444]"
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
                <Pause className="h-5 w-5 fill-current" />
              ) : (
                <Play className="ml-0.5 h-5 w-5 fill-current" />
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
          <SkipForward className="h-4 w-4 fill-current" />
        </motion.button>
      </div>

      <motion.div whileTap={tap} transition={SPRING}>
        <IconButton
          active={repeatMode !== "OFF"}
          aria-label={`Repeat mode: ${repeatMode.toLowerCase()}`}
          className="relative p-2"
          onClick={onCycleRepeat}
        >
          <Repeat className="h-4 w-4" />
          <AnimatePresence>
            {repeatMode === "ONE" && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0 }}
                transition={SPRING}
                className="absolute top-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#38bdf8] text-[10px] leading-none font-bold text-[#07131f]"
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

interface NextSongsListProps {
  tracks: Track[];
  currentTrackId: string;
  isPlaying: boolean;
  onSelectTrack: (track: Track) => void;
  onPlayNext?: (track: Track) => void;
  onEnqueue?: (tracks: Track | Track[]) => void;
  onRemoveQueueItem?: (index: number) => void;
}

const NextSongsList: FC<NextSongsListProps> = ({
  tracks,
  currentTrackId,
  isPlaying,
  onSelectTrack,
  onPlayNext,
  onEnqueue,
  onRemoveQueueItem,
}) => {
  return (
    <section
      aria-label="Next songs"
      className="min-h-0 space-y-3 [@media(max-height:600px)]:space-y-2"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-[15px] font-semibold text-slate-100">Next Songs</h3>
        <span className="font-mono text-xs font-medium text-slate-500 tabular-nums">
          {String(tracks.length).padStart(2, "0")}
        </span>
      </div>

      <motion.div layout className="space-y-1">
        <AnimatePresence initial={false} mode="popLayout">
          {tracks.map((track, idx) => {
            const isCurrent = track.id === currentTrackId;

            return (
              <motion.div
                key={`${track.id}-${idx}`}
                layout
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ ...SPRING, delay: idx * 0.04 }}
                className={`group flex w-full items-center justify-between gap-1.5 rounded-xl p-1.5 transition-colors [@media(max-height:600px)]:p-1 ${
                  isCurrent
                    ? "bg-[#1c192b]/95 shadow-[inset_2px_0_0_#38bdf8]"
                    : "hover:bg-[#1c192b]/50"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectTrack(track)}
                  className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]/60"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`w-4 shrink-0 font-mono text-[11px] tabular-nums ${
                        isCurrent ? "text-[#38bdf8]" : "text-slate-600"
                      }`}
                    >
                      {String(idx + 1).padStart(2, "0")}
                    </span>

                    <div className="h-9 w-9 shrink-0 overflow-hidden rounded-lg bg-[#1c192b] [@media(max-height:600px)]:h-6 [@media(max-height:600px)]:w-6">
                      <img
                        src={track.coverUrl}
                        alt={track.title}
                        className="h-full w-full object-cover"
                      />
                    </div>

                    <div className="min-w-0">
                      <p
                        className={`truncate text-sm leading-snug font-semibold [@media(max-height:600px)]:text-xs ${
                          isCurrent ? "text-[#38bdf8]" : "text-slate-100"
                        }`}
                      >
                        {track.title}
                      </p>
                      <p className="truncate text-xs leading-snug text-slate-400 [@media(max-height:600px)]:text-[11px]">
                        {track.artist}
                      </p>
                    </div>
                  </div>

                  {isCurrent && isPlaying ? (
                    <PlayingBars className="h-3.5 shrink-0" />
                  ) : (
                    <span className="shrink-0 font-mono text-xs text-slate-500 tabular-nums [@media(max-height:600px)]:text-[11px]">
                      {formatDuration(track.duration)}
                    </span>
                  )}
                </button>

                <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                  {onPlayNext && (
                    <button
                      type="button"
                      title="Play next"
                      aria-label={`Play ${track.title} next`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onPlayNext(track);
                      }}
                      className="cursor-pointer rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-cyan-300"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {onEnqueue && (
                    <button
                      type="button"
                      title="Add to queue"
                      aria-label={`Add ${track.title} to queue`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onEnqueue(track);
                      }}
                      className="cursor-pointer rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-fuchsia-300"
                    >
                      <ListPlus className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {onRemoveQueueItem && (
                    <button
                      type="button"
                      title="Remove from queue"
                      aria-label={`Remove ${track.title} from queue`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveQueueItem(idx);
                      }}
                      className="cursor-pointer rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-rose-300"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </motion.div>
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
  audioElement = null,
  shuffle,
  repeatMode,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onToggleShuffle,
  onCycleRepeat,
  onSelectTrack,
  onPlayNext,
  onEnqueue,
  onRemoveQueueItem,
  isFavorite = false,
  favoriteDisabled = false,
  onToggleFavorite,
  playlists = [],
  playlistsDisabled = false,
  onAddToPlaylist,
  onCreatePlaylistWithTrack,
}) => {
  const effectiveDuration = duration ?? currentTrack.duration;

  return (
    <MotionConfig reducedMotion="user">
      <motion.aside
        aria-label="Now playing and queue"
        variants={container}
        initial="hidden"
        animate="show"
        className="flex h-full min-h-0 w-76 shrink-0 flex-col gap-5 overflow-hidden bg-transparent px-6 py-6 font-sans select-none xl:w-84 [@media(max-height:600px)]:gap-2 [@media(max-height:600px)]:px-4 [@media(max-height:600px)]:py-3"
      >
        <div className="shrink-0 space-y-4 [@media(max-height:600px)]:space-y-1.5">
          <motion.div variants={item} className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-slate-100">Now Playing</h2>
            <div className="flex items-center gap-0.5">
              {onToggleFavorite && (
                <motion.div whileTap={{ scale: 0.85 }} transition={SPRING}>
                  <IconButton
                    active={isFavorite}
                    aria-label={isFavorite ? "Remove from favorites" : "Save to favorites"}
                    title={
                      favoriteDisabled
                        ? "Sign in to save favorites"
                        : isFavorite
                          ? "Remove from favorites"
                          : "Save to favorites"
                    }
                    disabled={favoriteDisabled}
                    className="p-2 disabled:cursor-not-allowed disabled:opacity-40"
                    onClick={onToggleFavorite}
                  >
                    <Heart
                      className={`h-4 w-4 transition-colors ${
                        isFavorite ? "fill-[#e879f9] text-[#e879f9]" : ""
                      }`}
                    />
                  </IconButton>
                </motion.div>
              )}
              {onAddToPlaylist && onCreatePlaylistWithTrack && (
                <AddToPlaylistMenu
                  playlists={playlists}
                  disabled={playlistsDisabled}
                  onAdd={onAddToPlaylist}
                  onCreate={onCreatePlaylistWithTrack}
                />
              )}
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
                className={`ml-1 h-1.5 w-1.5 rounded-full ${
                  isPlaying ? "bg-[#38bdf8] shadow-[0_0_8px_#38bdf8]" : "bg-slate-600"
                }`}
              />
            </div>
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
              className="relative aspect-square w-full max-w-[min(100%,28vh)] overflow-hidden rounded-2xl bg-[#1c192b] shadow-[0_24px_48px_-16px_rgba(7,6,14,0.9)] [@media(max-height:600px)]:max-w-[16vh]"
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
                  className="absolute inset-0 h-full w-full object-cover"
                />
              </AnimatePresence>

              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-2.5 left-2.5 h-3 w-3 rounded-tl-xs border-t-2 border-l-2 border-[#38bdf8]/75"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-2.5 bottom-2.5 h-3 w-3 rounded-br-xs border-r-2 border-b-2 border-[#e879f9]/75"
              />
            </motion.div>
          </motion.div>

          <motion.div variants={item} className="overflow-hidden text-center">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={currentTrack.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.22 }}
              >
                <h3 className="truncate text-[19px] font-bold tracking-tight text-slate-100">
                  {currentTrack.title}
                </h3>
                <p className="mt-0.5 truncate text-[15px] text-slate-400">{currentTrack.artist}</p>
              </motion.div>
            </AnimatePresence>
          </motion.div>

          <motion.div variants={item}>
            <WaveformScrubber
              audioElement={audioElement}
              trackId={currentTrack.id}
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

        <motion.div variants={item} className="min-h-0 flex-1 overflow-y-auto pr-1">
          <NextSongsList
            tracks={nextSongs}
            currentTrackId={currentTrack.id}
            isPlaying={isPlaying}
            onSelectTrack={onSelectTrack}
            onPlayNext={onPlayNext}
            onEnqueue={onEnqueue}
            onRemoveQueueItem={onRemoveQueueItem}
          />
        </motion.div>
      </motion.aside>
    </MotionConfig>
  );
};
