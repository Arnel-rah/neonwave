import React from "react";
import { Play } from "lucide-react";
import { Track } from "../types/music";

interface RecentlyListProps {
  tracks: Track[];
  currentTrack: Track;
  onSelectTrack: (track: Track) => void;
}

export const RecentlyList: React.FC<RecentlyListProps> = ({
  tracks,
  currentTrack,
  onSelectTrack,
}) => (
  <aside className="recently-list">
    <div className="recently-list-heading">
      <h2>Recently Listened</h2>
    </div>
    <div className="recently-list-items">
      {tracks.map((track) => (
        <button
          type="button"
          className={`recently-track${track.id === currentTrack.id ? " is-current" : ""}`}
          key={track.id}
          onClick={() => onSelectTrack(track)}
        >
          <span className="recently-track-cover">
            <img src={track.coverUrl} alt="" />
            <span>
              <Play />
            </span>
          </span>
          <span className="recently-track-copy">
            <strong>{track.title}</strong>
            <span>{track.artist}</span>
          </span>
        </button>
      ))}
    </div>
  </aside>
);
