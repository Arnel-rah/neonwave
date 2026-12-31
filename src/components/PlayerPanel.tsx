import { memo, useState } from "react";
import type { FC, KeyboardEvent, MouseEvent } from "react";
import { AnimatePresence, MotionConfig, motion, type Variants } from "framer-motion";
import {
  ChevronDown,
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
import { Cover } from "../profile/Cover";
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
          className="focus-visible:ring-accent/60 flex h-8 cursor-pointer items-center gap-0.75 focus:outline-none focus-visible:ring-2 [@media(max-height:600px)]:h-5"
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
                className={`flex-1 rounded-none transition-colors duration-200 ${
                  isPlayed
                    ? "bg-accent shadow-[0_0_6px_rgba(0,240,255,0.65)]"
                    : isPreview
                      ? "bg-magenta/60"
                      : "bg-line"
                }`}
              />
            );
          })}
        </div>
        {hoverRatio !== null && (
          <div
            className="border-line bg-page text-accent pointer-events-none absolute -top-7 z-10 -translate-x-1/2 rounded-none border px-2 py-0.5 font-mono text-[13px] font-medium tabular-nums shadow-[0_0_12px_rgba(0,240,255,0.25)]"
            style={{ left: `${clamp(hoverRatio * 100, 6, 94)}%` }}
          >
            {formatDuration(Math.round(hoverRatio * safeDuration))}
          </div>
        )}
      </div>

      <div className="text-muted flex items-center justify-between font-mono text-xs font-medium tabular-nums">
        <span className="text-accent">{formatDuration(currentTime)}</span>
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
  "w-10 h-10 rounded-none flex items-center justify-center text-ink-2 transition-colors duration-150 hover:text-accent cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60";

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
          className={`p-2 transition-colors ${shuffle ? "text-magenta" : ""}`}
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
          className={`cyber-cut focus-visible:ring-accent/60 relative flex h-12 w-12 cursor-pointer items-center justify-center border transition-colors duration-200 focus:outline-none focus-visible:ring-2 ${
            isPlaying
              ? "border-accent/60 bg-accent-soft hover:border-accent text-accent shadow-[0_0_16px_rgba(0,240,255,0.15)] hover:bg-[#0a3d50]"
              : "border-magenta/60 bg-magenta-soft hover:border-magenta text-magenta shadow-[0_0_16px_rgba(255,43,214,0.15)] hover:bg-[#4a0f4a]"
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
          className={`relative p-2 transition-colors ${repeatMode !== "OFF" ? "text-magenta" : ""}`}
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
                className="bg-magenta absolute top-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-none font-mono text-[13px] leading-none font-bold text-[#100318]"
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

const NEXT_SONGS_PAGE_SIZE = 30;

const NextSongsList = memo(function NextSongsList({
  tracks,
  currentTrackId,
  isPlaying,
  onSelectTrack,
  onPlayNext,
  onEnqueue,
  onRemoveQueueItem,
}: NextSongsListProps) {
  const [visibleCount, setVisibleCount] = useState(NEXT_SONGS_PAGE_SIZE);
  const visibleTracks = tracks.slice(0, visibleCount);
  const remaining = tracks.length - visibleTracks.length;

  return (
    <section
      aria-label="Next songs"
      className="min-h-0 space-y-3 [@media(max-height:600px)]:space-y-2"
    >
      <div className="border-line flex items-end justify-between border-b pb-2">
        <h3 className="neon-cyan font-display text-[14px] font-extrabold tracking-[0.2em] uppercase">
          Next Songs
        </h3>
        <span className="text-magenta font-mono text-[13px] font-bold tabular-nums">
          {String(tracks.length).padStart(2, "0")}
        </span>
      </div>

      <motion.div layout className="space-y-1">
        <AnimatePresence initial={false} mode="popLayout">
          {visibleTracks.map((track, idx) => {
            const isCurrent = track.id === currentTrackId;

            return (
              <motion.div
                key={`${track.id}-${idx}`}
                layout
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ ...SPRING, delay: Math.min(idx, 6) * 0.025 }}
                className={`group flex w-full items-center justify-between gap-1.5 border-l-2 p-1.5 transition-colors [@media(max-height:600px)]:p-1 ${
                  isCurrent ? "border-accent bg-accent-soft" : "hover:bg-subtle border-transparent"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectTrack(track)}
                  className="focus-visible:ring-accent/50 flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 text-left focus:outline-none focus-visible:ring-2"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`w-4 shrink-0 font-mono text-[14px] tabular-nums ${
                        isCurrent ? "text-accent" : "text-faint"
                      }`}
                    >
                      {String(idx + 1).padStart(2, "0")}
                    </span>

                    <div className="bg-subtle h-9 w-9 shrink-0 overflow-hidden [@media(max-height:600px)]:h-6 [@media(max-height:600px)]:w-6">
                      <img
                        src={track.coverUrl}
                        alt={track.title}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                    </div>

                    <div className="min-w-0">
                      <p
                        className={`font-display truncate text-xs leading-snug font-bold tracking-[0.02em] uppercase [@media(max-height:600px)]:text-[14px] ${
                          isCurrent ? "neon-cyan" : "text-ink group-hover:text-magenta"
                        }`}
                      >
                        {track.title}
                      </p>
                      <p className="text-muted truncate text-xs leading-snug [@media(max-height:600px)]:text-[14px]">
                        {track.artist}
                      </p>
                    </div>
                  </div>

                  {isCurrent && isPlaying ? (
                    <PlayingBars className="h-3.5 shrink-0" />
                  ) : (
                    <span className="text-muted shrink-0 font-mono text-xs tabular-nums [@media(max-height:600px)]:text-[14px]">
                      {formatDuration(track.duration)}
                    </span>
                  )}
                </button>

                <div className="flex shrink-0 items-center gap-0.5 opacity-100 transition-opacity lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100">
                  {onPlayNext && (
                    <button
                      type="button"
                      title="Play next"
                      aria-label={`Play ${track.title} next`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onPlayNext(track);
                      }}
                      className="text-muted hover:bg-subtle hover:text-accent hover:border-line cursor-pointer rounded-none border border-transparent p-1 transition-colors"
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
                      className="text-muted hover:bg-subtle hover:text-magenta hover:border-line cursor-pointer rounded-none border border-transparent p-1 transition-colors"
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
                      className="text-muted hover:bg-danger-soft hover:text-danger hover:border-danger/50 cursor-pointer rounded-none border border-transparent p-1 transition-colors"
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

      {remaining > 0 && (
        <button
          type="button"
          onClick={() =>
            setVisibleCount((count) => Math.min(tracks.length, count + NEXT_SONGS_PAGE_SIZE))
          }
          className="text-muted hover:text-accent w-full cursor-pointer rounded-none py-2 text-center font-mono text-[12px] tracking-[0.12em] uppercase transition-colors"
        >
          Show {Math.min(NEXT_SONGS_PAGE_SIZE, remaining)} more ({remaining} left)
        </button>
      )}
    </section>
  );
});

interface PlayerActionButtonsProps {
  isPlaying: boolean;
  isFavorite: boolean;
  favoriteDisabled: boolean;
  onToggleFavorite?: () => void;
  playlists: PlaylistSummary[];
  playlistsDisabled: boolean;
  onAddToPlaylist?: (playlistId: number) => Promise<boolean>;
  onCreatePlaylistWithTrack?: (name: string) => Promise<boolean>;
  showStatus?: boolean;
}

const PlayerActionButtons: FC<PlayerActionButtonsProps> = ({
  isPlaying,
  isFavorite,
  favoriteDisabled,
  onToggleFavorite,
  playlists,
  playlistsDisabled,
  onAddToPlaylist,
  onCreatePlaylistWithTrack,
  showStatus = false,
}) => (
  <>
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
            className={`h-4 w-4 transition-colors ${isFavorite ? "fill-danger text-danger" : ""}`}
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
    {showStatus && (
      <motion.span
        aria-hidden="true"
        animate={
          isPlaying ? { opacity: [1, 0.35, 1], scale: [1, 1.3, 1] } : { opacity: 0.4, scale: 1 }
        }
        transition={
          isPlaying ? { duration: 1.4, repeat: Infinity, ease: "easeInOut" } : { duration: 0.2 }
        }
        className={`ml-1 h-1.5 w-1.5 ${isPlaying ? "bg-accent shadow-[0_0_8px_rgba(0,240,255,0.85)]" : "bg-line"}`}
      />
    )}
  </>
);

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
        className="hidden h-full min-h-0 w-76 shrink-0 flex-col gap-4 overflow-hidden px-5 py-5 font-sans select-none lg:flex xl:w-84 [@media(max-height:600px)]:gap-2 [@media(max-height:600px)]:px-4 [@media(max-height:600px)]:py-3"
      >
        <div className="shrink-0 space-y-4 [@media(max-height:600px)]:space-y-1.5">
          <motion.div variants={item} className="flex items-center justify-between">
            <h2 className="neon-cyan font-display text-[14px] font-extrabold tracking-[0.2em] uppercase">
              Now Playing
            </h2>
            <div className="flex items-center gap-0.5">
              <PlayerActionButtons
                isPlaying={isPlaying}
                isFavorite={isFavorite}
                favoriteDisabled={favoriteDisabled}
                onToggleFavorite={onToggleFavorite}
                playlists={playlists}
                playlistsDisabled={playlistsDisabled}
                onAddToPlaylist={onAddToPlaylist}
                onCreatePlaylistWithTrack={onCreatePlaylistWithTrack}
                showStatus
              />
            </div>
          </motion.div>

          <motion.div variants={item} className="relative flex justify-center px-1">
            <motion.div
              animate={{ scale: isPlaying ? 1 : 0.98 }}
              transition={{ type: "spring", stiffness: 180, damping: 20 }}
              className="cyber-scanlines bg-subtle relative aspect-square w-full max-w-[min(100%,28vh)] overflow-hidden [@media(max-height:600px)]:max-w-[16vh]"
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
                <h3 className="chromatic-text text-ink font-display truncate text-base font-black tracking-tight uppercase">
                  {currentTrack.title}
                </h3>
                <p className="text-muted mt-1 truncate font-mono text-xs">{currentTrack.artist}</p>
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

interface MobileMiniPlayerProps {
  currentTrack: Track;
  isPlaying: boolean;
  currentTime: number;
  duration?: number;
  onTogglePlay: () => void;
  onNext: () => void;
  onOpen: () => void;
}

export const MobileMiniPlayer: FC<MobileMiniPlayerProps> = ({
  currentTrack,
  isPlaying,
  currentTime,
  duration,
  onTogglePlay,
  onNext,
  onOpen,
}) => {
  const total = Math.max(1, duration ?? currentTrack.duration);
  const progress = (clamp(currentTime, 0, total) / total) * 100;

  return (
    <div className="relative lg:hidden">
      <div
        aria-hidden="true"
        className="bg-line-soft absolute inset-x-0 top-0 h-0.5 overflow-hidden"
      >
        <div
          className="bg-accent h-full shadow-[0_0_8px_rgba(0,240,255,0.65)] transition-[width] duration-300"
          style={{ width: `${progress}%` }}
        />
      </div>
      <div className="flex items-center gap-1.5 px-3 pt-1.5 pb-1">
        <button
          type="button"
          onClick={onOpen}
          aria-label={`Open player: ${currentTrack.title}`}
          className="focus-visible:outline-accent flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-3 py-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <Cover url={currentTrack.coverUrl} alt={currentTrack.title} className="h-11 w-11" />
          <span className="min-w-0 flex-1">
            <span className="text-ink font-display block truncate text-[13px] leading-tight font-bold tracking-[0.02em] uppercase">
              {currentTrack.title}
            </span>
            <span className="text-muted mt-1 block truncate font-mono text-[13px] leading-tight">
              {currentTrack.artist}
            </span>
          </span>
        </button>
        <IconButton
          aria-label={isPlaying ? "Pause track" : "Play track"}
          onClick={onTogglePlay}
          className="bg-accent-soft border-accent/40 text-accent hover:border-accent h-11 w-11 shrink-0 border p-0 hover:bg-[#0a3d50]"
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
        </IconButton>
        <IconButton
          aria-label="Next track"
          onClick={onNext}
          className="text-ink-2 hover:text-accent h-11 w-11 shrink-0 p-0"
        >
          <SkipForward className="h-4 w-4 fill-current" />
        </IconButton>
      </div>
    </div>
  );
};

interface MobilePlayerSheetProps extends PlayerPanelProps {
  onClose: () => void;
}

export const MobilePlayerSheet: FC<MobilePlayerSheetProps> = ({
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
  onClose,
}) => {
  const effectiveDuration = duration ?? currentTrack.duration;

  return (
    <MotionConfig reducedMotion="user">
      <motion.section
        role="dialog"
        aria-modal="true"
        aria-label="Now playing"
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", stiffness: 340, damping: 36 }}
        className="bg-page text-ink fixed inset-0 z-[60] flex h-dvh w-full flex-col overflow-hidden font-sans select-none lg:hidden"
      >
        <header className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2">
          <IconButton
            aria-label="Close player"
            onClick={onClose}
            className="text-ink hover:text-magenta h-11 w-11 justify-self-start p-0"
          >
            <ChevronDown className="h-5 w-5" />
          </IconButton>
          <div className="min-w-0 text-center">
            <p className="text-faint font-mono text-[10px] font-bold tracking-[0.22em] uppercase">
              Now playing
            </p>
            <p className="text-ink-2 font-display truncate text-xs font-bold tracking-[0.06em] uppercase">
              {currentTrack.album || "Auralis"}
            </p>
          </div>
          <div className="flex items-center gap-0.5 justify-self-end">
            <PlayerActionButtons
              isPlaying={isPlaying}
              isFavorite={isFavorite}
              favoriteDisabled={favoriteDisabled}
              onToggleFavorite={onToggleFavorite}
              playlists={playlists}
              playlistsDisabled={playlistsDisabled}
              onAddToPlaylist={onAddToPlaylist}
              onCreatePlaylistWithTrack={onCreatePlaylistWithTrack}
            />
          </div>
        </header>

        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-5 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <div className="flex shrink-0 justify-center px-1">
            <motion.div
              animate={{ scale: isPlaying ? 1 : 0.97 }}
              transition={{ type: "spring", stiffness: 180, damping: 20 }}
              className="cyber-scanlines bg-subtle relative aspect-square w-full max-w-[min(76vw,300px)] overflow-hidden"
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
            </motion.div>
          </div>

          <div className="min-w-0 shrink-0 overflow-hidden text-center">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={currentTrack.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.22 }}
              >
                <h2 className="chromatic-text text-ink font-display truncate text-xl leading-tight font-black tracking-tight uppercase">
                  {currentTrack.title}
                </h2>
                <p className="text-muted mt-1 truncate font-mono text-sm">{currentTrack.artist}</p>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="shrink-0">
            <WaveformScrubber
              audioElement={audioElement}
              trackId={currentTrack.id}
              currentTime={currentTime}
              duration={effectiveDuration}
              isPlaying={isPlaying}
              onSeek={onSeek}
            />
          </div>

          <div className="shrink-0">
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

          <div className="shrink-0">
            <NextSongsList
              tracks={nextSongs}
              currentTrackId={currentTrack.id}
              isPlaying={isPlaying}
              onSelectTrack={onSelectTrack}
              onPlayNext={onPlayNext}
              onEnqueue={onEnqueue}
              onRemoveQueueItem={onRemoveQueueItem}
            />
          </div>
        </div>
      </motion.section>
    </MotionConfig>
  );
};
