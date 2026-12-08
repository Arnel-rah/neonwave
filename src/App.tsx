import { useState, useEffect, useMemo } from "react";
import { Header } from "./components/Header";
import { Sidebar } from "./components/Sidebar";
import { MainView } from "./components/MainView";
import { QueueDrawer } from "./components/QueueDrawer";
import { PlayerBar } from "./components/PlayerBar";
import { NavSection, Playlist, Track } from "./types/music";

const MOCK_TRACKS: Track[] = [
  {
    id: "1",
    number: "01",
    title: "Neon Skyline",
    artist: "SYNTH//GHOST",
    album: "After Dark",
    year: "2089",
    duration: 252,
    coverUrl:
      "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=500&q=80",
  },
  {
    id: "2",
    number: "02",
    title: "Digital Hearts",
    artist: "SYNTH//GHOST",
    album: "After Dark",
    year: "2089",
    duration: 228,
    coverUrl:
      "https://images.unsplash.com/photo-1563089145-599997674d42?w=500&q=80",
  },
  {
    id: "3",
    number: "03",
    title: "Midnight Circuit",
    artist: "SYNTH//GHOST",
    album: "After Dark",
    year: "2089",
    duration: 272,
    coverUrl:
      "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=500&q=80",
  },
  {
    id: "4",
    number: "04",
    title: "Ghost in the Signal",
    artist: "SYNTH//GHOST",
    album: "After Dark",
    year: "2089",
    duration: 301,
    coverUrl:
      "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=500&q=80",
  },
  {
    id: "5",
    number: "05",
    title: "Last Train to Neo Tokyo",
    artist: "SYNTH//GHOST",
    album: "After Dark",
    year: "2089",
    duration: 246,
    coverUrl:
      "https://images.unsplash.com/photo-1503899036084-c55cdd92da26?w=500&q=80",
  },
];

const MOCK_PLAYLISTS: Playlist[] = [
  {
    id: "pl-1",
    name: "Night Drive 2089",
    trackCount: 18,
    coverUrl:
      "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=200&q=80",
  },
  {
    id: "pl-2",
    name: "Cyber Coding Session",
    trackCount: 32,
    coverUrl:
      "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=200&q=80",
  },
  {
    id: "pl-3",
    name: "Outrun Classics",
    trackCount: 24,
    coverUrl:
      "https://images.unsplash.com/photo-1563089145-599997674d42?w=200&q=80",
  },
];

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>("HOME");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentTrackId, setCurrentTrackId] = useState("3"); // Midnight Circuit
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(134);
  const [volume, setVolume] = useState(75);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<"OFF" | "ALL" | "ONE">("ALL");
  const [likedIds, setLikedIds] = useState<string[]>(["3", "5"]);
  const [showQueue, setShowQueue] = useState(true);

  const currentTrack = useMemo(
    () =>
      MOCK_TRACKS.find((t) => t.id === currentTrackId) ?? MOCK_TRACKS[0],
    [currentTrackId]
  );

  // Filtrage des pistes selon la section active + barre de recherche
  const displayedTracks = useMemo(() => {
    let list = MOCK_TRACKS;

    if (activeSection === "FAVORITES") {
      list = list.filter((t) => likedIds.includes(t.id));
    }

    const q = searchQuery.toLowerCase().trim();
    if (!q) return list;

    return list.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q)
    );
  }, [activeSection, searchQuery, likedIds]);

  const handleSelectTrack = (track: Track) => {
    setCurrentTrackId(track.id);
    setCurrentTime(0);
    setIsPlaying(true);
  };

  const handleNext = () => {
    const idx = MOCK_TRACKS.findIndex((t) => t.id === currentTrack.id);
    if (shuffle) {
      const nextIdx = Math.floor(Math.random() * MOCK_TRACKS.length);
      setCurrentTrackId(MOCK_TRACKS[nextIdx].id);
    } else {
      const nextIdx = (idx + 1) % MOCK_TRACKS.length;
      setCurrentTrackId(MOCK_TRACKS[nextIdx].id);
    }
    setCurrentTime(0);
  };

  const handlePrev = () => {
    if (currentTime > 3) {
      setCurrentTime(0);
      return;
    }
    const idx = MOCK_TRACKS.findIndex((t) => t.id === currentTrack.id);
    const prevIdx = idx === 0 ? MOCK_TRACKS.length - 1 : idx - 1;
    setCurrentTrackId(MOCK_TRACKS[prevIdx].id);
    setCurrentTime(0);
  };

  const toggleLike = (id: string) => {
    setLikedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const cycleRepeat = () => {
    setRepeatMode((prev) =>
      prev === "OFF" ? "ALL" : prev === "ALL" ? "ONE" : "OFF"
    );
  };

  // Progression simulée de la piste
  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      setCurrentTime((prev) => {
        if (prev + 1 >= currentTrack.duration) {
          if (repeatMode === "ONE") return 0;
          handleNext();
          return 0;
        }
        return prev + 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isPlaying, currentTrack.duration, repeatMode, shuffle]);

  // Raccourci clavier Espace (hors champ texte)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.code === "Space") {
        e.preventDefault();
        setIsPlaying((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#070410] text-white flex flex-col">
      {/* Barre supérieure */}
      <Header
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        isOnline={true}
        canGoBack={activeSection !== "HOME"}
        onGoBack={() => setActiveSection("HOME")}
      />

      {/* Zone centrale : Sidebar + Contenu Principal + File d'attente */}
      <div className="flex-1 flex overflow-hidden">
        <Sidebar
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          playlists={MOCK_PLAYLISTS}
          likedCount={likedIds.length}
        />

        <MainView
          tracks={displayedTracks}
          currentTrack={currentTrack}
          isPlaying={isPlaying}
          likedIds={likedIds}
          onSelectTrack={handleSelectTrack}
          onTogglePlay={() => setIsPlaying((prev) => !prev)}
          onToggleLike={toggleLike}
        />

        {showQueue && (
          <QueueDrawer
            tracks={MOCK_TRACKS}
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            onSelectTrack={handleSelectTrack}
            onClose={() => setShowQueue(false)}
          />
        )}
      </div>

      {/* Barre de lecture persistante en bas */}
      <PlayerBar
        track={currentTrack}
        isPlaying={isPlaying}
        isLiked={likedIds.includes(currentTrack.id)}
        currentTime={currentTime}
        volume={volume}
        shuffle={shuffle}
        repeatMode={repeatMode}
        showQueue={showQueue}
        onTogglePlay={() => setIsPlaying((prev) => !prev)}
        onToggleLike={() => toggleLike(currentTrack.id)}
        onPrev={handlePrev}
        onNext={handleNext}
        onSeek={setCurrentTime}
        onChangeVolume={setVolume}
        onToggleShuffle={() => setShuffle((prev) => !prev)}
        onCycleRepeat={cycleRepeat}
        onToggleQueue={() => setShowQueue((prev) => !prev)}
      />
    </div>
  );
}