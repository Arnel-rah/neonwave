import React from "react";
import { Play, Pause, Heart, Clock, Disc3 } from "lucide-react";
import { Track } from "../types/music";

interface MainViewProps {
  tracks: Track[];
  currentTrack: Track;
  isPlaying: boolean;
  likedIds: string[];
  onSelectTrack: (track: Track) => void;
  onTogglePlay: () => void;
  onToggleLike: (id: string) => void;
}

const formatDuration = (sec: number) => {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
};

export const MainView: React.FC<MainViewProps> = ({
  tracks,
  currentTrack,
  isPlaying,
  likedIds,
  onSelectTrack,
  onTogglePlay,
  onToggleLike,
}) => {
  return (
    <main className="main-view flex-1 overflow-y-auto px-8 py-6 bg-gradient-to-b from-[#170b36] via-[#0b061d] to-[#070410]">
      {/* Hero Banner Album */}
      <section className="featured-album flex flex-col md:flex-row items-center md:items-end gap-7 pb-8 border-b border-[#00f0ff]/15">
        <div className="featured-cover w-48 h-48 rounded-2xl overflow-hidden border-2 border-[#ff00aa]/70 shadow-[0_12px_35px_rgba(255,0,170,0.35)] shrink-0">
          <img
            src={currentTrack.coverUrl}
            alt={currentTrack.album}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="featured-copy flex flex-col items-center md:items-start text-center md:text-left">
          <span className="featured-eyebrow text-xs font-bold tracking-[0.25em] text-[#ff00aa] uppercase">
            FEATURED RELEASE • {currentTrack.year}
          </span>
          <h1 className="text-4xl md:text-5xl font-extrabold text-white tracking-tight mt-2 drop-shadow-[0_0_18px_rgba(0,240,255,0.35)]">
            {currentTrack.album}
          </h1>
          <p className="text-sm text-cyan-200/75 mt-2">
            By <span className="text-[#00f0ff] font-semibold">{currentTrack.artist}</span> •{" "}
            {tracks.length} titres
          </p>

          <div className="flex items-center gap-4 mt-5">
            <button
              onClick={onTogglePlay}
              className="px-7 py-3 rounded-full bg-[#00f0ff] text-[#070410] font-bold text-sm tracking-wider flex items-center gap-2.5 shadow-[0_0_20px_rgba(0,240,255,0.6)] hover:brightness-110 transition-all cursor-pointer"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-4 h-4 fill-current" /> PAUSE
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" /> ÉCOUTER
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Tableau des pistes */}
      <section className="track-section mt-6" aria-label="Album tracks">
        <div className="track-table-header grid grid-cols-12 text-xs font-semibold tracking-wider text-cyan-200/50 uppercase px-4 pb-3 border-b border-white/10">
          <div className="col-span-1">#</div>
          <div className="col-span-6">Titre</div>
          <div className="col-span-3 hidden sm:block">Album</div>
          <div className="col-span-2 flex justify-end">
            <Clock className="w-4 h-4" />
          </div>
        </div>

        <div className="track-list mt-2 flex flex-col gap-1">
          {tracks.map((track, idx) => {
            const isCurrent = track.id === currentTrack.id;
            const isLiked = likedIds.includes(track.id);

            return (
              <div
                key={track.id}
                onDoubleClick={() => onSelectTrack(track)}
                className={`track-row grid grid-cols-12 items-center px-4 py-3 rounded-xl text-sm transition-all group cursor-pointer ${
                  isCurrent
                    ? "is-current bg-[#ff00aa]/15 border border-[#ff00aa]/40 text-white"
                    : "hover:bg-white/5 text-cyan-100/80"
                }`}
              >
                {/* Numéro / Bouton Play au survol */}
                <div className="track-index col-span-1 flex items-center">
                  <button
                    onClick={() =>
                      isCurrent ? onTogglePlay() : onSelectTrack(track)
                    }
                    className={`font-semibold cursor-pointer ${
                      isCurrent ? "text-[#ff00aa]" : "text-cyan-200/60"
                    }`}
                  >
                    {isCurrent && isPlaying ? (
                      <Pause className="w-4 h-4 fill-current text-[#ff00aa]" />
                    ) : (
                      <span className="group-hover:hidden">{idx + 1}</span>
                    )}
                    {!(isCurrent && isPlaying) && (
                      <Play className="w-4 h-4 fill-current text-[#00f0ff] hidden group-hover:block" />
                    )}
                  </button>
                </div>

                {/* Pochette + Titre */}
                <div
                  onClick={() => onSelectTrack(track)}
                  className="track-metadata col-span-6 flex items-center gap-3.5 truncate"
                >
                  <img
                    src={track.coverUrl}
                    alt={track.title}
                    className="w-10 h-10 rounded-md object-cover shrink-0"
                  />
                  <div className="truncate">
                    <p
                      className={`font-semibold truncate ${
                        isCurrent ? "text-[#00f0ff]" : "text-white"
                      }`}
                    >
                      {track.title}
                    </p>
                    <p className="text-xs text-cyan-200/50 truncate">
                      {track.artist}
                    </p>
                  </div>
                </div>

                {/* Album */}
                <div className="track-album col-span-3 hidden sm:block text-xs text-cyan-200/60 truncate">
                  {track.album}
                </div>

                {/* Like + Durée */}
                <div className="track-actions col-span-2 flex items-center justify-end gap-4">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleLike(track.id);
                    }}
                    className={`track-like cursor-pointer transition-opacity ${
                      isLiked
                        ? "is-liked text-[#ff00aa] opacity-100"
                        : "text-cyan-200/40 opacity-0 group-hover:opacity-100 hover:text-white"
                    }`}
                  >
                    <Heart
                      className={`w-4 h-4 ${isLiked ? "fill-current" : ""}`}
                    />
                  </button>
                  <span className="text-xs text-cyan-200/70 tabular-nums">
                    {formatDuration(track.duration)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
        {tracks.length === 0 && (
          <div className="empty-library">
            <Disc3 aria-hidden="true" />
            <p>No tracks found</p>
            <span>Try another search or choose a different section.</span>
          </div>
        )}
      </section>
    </main>
  );
};