import React from "react";
import { Heart, Play, Pause, Disc3 } from "lucide-react";
import { Track } from "../types/music";
import { RecentlyList } from "./RecentlyList";

interface MainViewProps {
  tracks: Track[];
  recentTracks: Track[];
  currentTrack: Track;
  nextTrack: Track;
  isPlaying: boolean;
  likedIds: string[];
  onSelectTrack: (track: Track) => void;
  onTogglePlay: () => void;
  onToggleLike: (id: string) => void;
}

export const MainView: React.FC<MainViewProps> = ({
  tracks,
  recentTracks,
  currentTrack,
  nextTrack,
  isPlaying,
  likedIds,
  onSelectTrack,
  onTogglePlay,
  onToggleLike,
}) => {
  return (
    <main className="main-view">
      <div className="main-feed">
        <section className="now-playing">
          <div className="now-playing-art">
            <img
              className="now-playing-cover"
              src={currentTrack.coverUrl}
              alt=""
            />
            <span className="now-playing-art-index">
              {currentTrack.number} / {currentTrack.year}
            </span>
          </div>
          <div className="now-playing-info">
            <span className="now-playing-kicker">NOW TRANSMITTING</span>
            <div className="now-playing-copy">
              <h1>{currentTrack.title}</h1>
              <p>{currentTrack.artist}</p>
            </div>
            <div className="now-playing-meta">
              <span>{currentTrack.album}</span>
              <span>{currentTrack.year}</span>
            </div>
            <button
              type="button"
              className="now-playing-play"
              onClick={onTogglePlay}
            >
              {isPlaying ? <Pause /> : <Play />}
              {isPlaying ? "PAUSE TRANSMISSION" : "PLAY TRANSMISSION"}
            </button>
          </div>
          <div className="now-playing-next">
            <span className="now-playing-next-label">UP NEXT // SIGNAL</span>
            <div className="now-playing-next-track">
              <img src={nextTrack.coverUrl} alt="" />
              <div>
                <strong>{nextTrack.title}</strong>
                <span>{nextTrack.artist}</span>
              </div>
            </div>
          </div>
        </section>

        <section className="featured-section">
          <div className="section-heading">
            <div>
              <span className="section-kicker">CURATED FREQUENCY</span>
              <h2>Featured for you</h2>
            </div>
            <span>See Other</span>
          </div>
          <article className="featured-banner">
            <div className="featured-banner-copy">
              <span>{currentTrack.year} · VETSO SELECTS</span>
              <h2>{currentTrack.album}</h2>
              <p>
                {currentTrack.title} <span>by {currentTrack.artist}</span>
              </p>
              <button type="button" onClick={onTogglePlay}>
                {isPlaying ? <Pause /> : <Play />}
                {isPlaying ? "PAUSE" : "LISTEN NOW"}
              </button>
            </div>
            <div className="featured-banner-art">
              <img src={currentTrack.coverUrl} alt="" />
            </div>
          </article>
        </section>

        <section className="recommendations">
          <div className="section-heading">
            <div>
              <span className="section-kicker">YOUR NEXT DISCOVERY</span>
              <h2>Recommended Albums</h2>
            </div>
            <span>Browse</span>
          </div>
          {tracks.length > 0 ? (
            <div className="album-grid">
              {tracks.map((track) => {
                const isLiked = likedIds.includes(track.id);
                return (
                  <article className="album-card" key={track.id}>
                    <button
                      className="album-card-art"
                      type="button"
                      onClick={() => onSelectTrack(track)}
                      aria-label={`Play ${track.title}`}
                    >
                      <img src={track.coverUrl} alt="" />
                      <span>
                        {track.id === currentTrack.id && isPlaying ? (
                          <Pause />
                        ) : (
                          <Play />
                        )}
                      </span>
                    </button>
                    <div className="album-card-copy">
                      <div>
                        <h3>{track.title}</h3>
                        <p>{track.artist}</p>
                      </div>
                      <button
                        type="button"
                        className={`album-card-like${isLiked ? " is-liked" : ""}`}
                        onClick={() => onToggleLike(track.id)}
                        aria-label={`${isLiked ? "Remove" : "Add"} ${track.title} ${isLiked ? "from" : "to"} favorites`}
                        aria-pressed={isLiked}
                      >
                        <Heart />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="empty-library">
              <Disc3 aria-hidden="true" />
              <p>No tracks found</p>
              <span>Try another search or choose a different section.</span>
            </div>
          )}
        </section>
      </div>
      <RecentlyList
        tracks={recentTracks}
        currentTrack={currentTrack}
        onSelectTrack={onSelectTrack}
      />
    </main>
  );
};
