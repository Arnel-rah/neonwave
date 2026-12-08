import React from "react";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Heart,
} from "lucide-react";
import { Track } from "../types/music";

interface PlayerBarProps {
  track: Track;
  isPlaying: boolean;
  isLiked: boolean;
  currentTime: number;
  nextTrack: Track;
  shuffle: boolean;
  repeatMode: "OFF" | "ALL" | "ONE";
  onTogglePlay: () => void;
  onToggleLike: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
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
  nextTrack,
  shuffle,
  repeatMode,
  onTogglePlay,
  onToggleLike,
  onPrev,
  onNext,
  onSeek,
  onToggleShuffle,
  onCycleRepeat,
}) => {
  const progress = Math.min(100, (currentTime / track.duration) * 100);

  return (
    <footer className="player-bar" aria-label="Music player">
      <div className="player-track">
        <div className="player-track-art">
          <img src={track.coverUrl} alt="" />
        </div>
        <div className="player-track-info">
          <span className="player-track-label">NOW PLAYING</span>
          <h4>{track.title}</h4>
          <p>{track.artist}</p>
        </div>
        <button
          type="button"
          onClick={onToggleLike}
          className={`player-like ${
            isLiked
              ? "is-liked"
              : ""
          }`}
          aria-label={`${isLiked ? "Remove" : "Add"} ${track.title} ${isLiked ? "from" : "to"} favorites`}
          aria-pressed={isLiked}
        >
          <Heart className={`w-4 h-4 ${isLiked ? "fill-current" : ""}`} />
        </button>
      </div>

      <div className="player-controls">
        <div className="player-control-buttons">
          <button
            type="button"
            onClick={onToggleShuffle}
            className={`player-mode-button${shuffle ? " is-active" : ""}`}
            aria-label="Toggle shuffle"
            aria-pressed={shuffle}
          >
            <Shuffle className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onPrev}
            className="player-skip-button"
            aria-label="Previous track"
          >
            <SkipBack className="w-5 h-5 fill-current" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            className="player-main-toggle"
            aria-label={isPlaying ? "Pause playback" : "Start playback"}
          >
            {isPlaying ? (
              <Pause aria-hidden="true" />
            ) : (
              <Play aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onNext}
            className="player-skip-button"
            aria-label="Next track"
          >
            <SkipForward className="w-5 h-5 fill-current" />
          </button>

          <button
            type="button"
            onClick={onCycleRepeat}
            className={`player-mode-button${repeatMode !== "OFF" ? " is-active" : ""}`}
            aria-label={`Repeat ${repeatMode.toLowerCase()}`}
            aria-pressed={repeatMode !== "OFF"}
          >
            <Repeat className="w-4 h-4" />
            {repeatMode === "ONE" && (
              <span className="player-repeat-badge">1</span>
            )}
          </button>
        </div>

        <div className="player-timeline">
          <span className="player-time">{formatTime(currentTime)}</span>
          <input
            className="player-progress"
            type="range"
            min={0}
            max={track.duration}
            value={currentTime}
            onChange={(event) => onSeek(Number(event.target.value))}
            style={{
              background: `linear-gradient(90deg, var(--accent) 0%, var(--accent-hot) ${progress}%, #293345 ${progress}%, #293345 100%)`,
            }}
            aria-label="Playback position"
          />
          <span className="player-time">{formatTime(track.duration)}</span>
        </div>
      </div>

      <div className="player-up-next">
        <span className="player-up-next-label">UP NEXT</span>
        <div className="player-up-next-track">
          <img src={nextTrack.coverUrl} alt="" />
          <strong>{nextTrack.title}</strong>
        </div>
      </div>
    </footer>
  );
};