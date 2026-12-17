import { useState, useEffect, useMemo, useCallback } from "react";
import { Sidebar } from "./components/Sidebar";
import { MainView } from "./components/MainView";
import { PlayerPanel } from "./components/PlayerPanel";
import { useAuth } from "./auth/AuthContext";
import { loginUrl } from "./lib/api";
import { useScrobbler } from "./scrobbling/useScrobbler";
import { FeedTab, NavSection, Track } from "./types/music";
import { RecentView } from "./profile/RecentView";
import { FriendsView } from "./profile/FriendsView";

const HERO_TRACK: Track = {
  id: "hero-changes",
  number: "00",
  title: "Changes",
  artist: "Justin Bieber",
  album: "CHANGES",
  year: "2020",
  duration: 214,
  coverUrl: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=1000&q=80",
};

const HOTTEST_TRACKS: Track[] = [
  {
    id: "hot-1",
    number: "01",
    title: "Don't Start Now",
    artist: "Dua Lipa",
    subtitle: "Don't Start Now",
    album: "Future Nostalgia",
    year: "2020",
    duration: 183,
    coverUrl: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=500&q=80",
  },
  {
    id: "hot-2",
    number: "02",
    title: "HIGHEST IN THE ROOM",
    artist: "Travis Scott",
    subtitle: "HIGHEST IN THE MOON",
    album: "JACKBOYS",
    year: "2019",
    duration: 175,
    coverUrl: "https://images.unsplash.com/photo-1534447677768-be436bb09401?w=500&q=80",
  },
  {
    id: "hot-3",
    number: "03",
    title: "After Hours",
    artist: "The Weeknd",
    subtitle: "After Hours",
    album: "After Hours",
    year: "2020",
    duration: 201,
    coverUrl: "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=500&q=80",
  },
  {
    id: "hot-4",
    number: "04",
    title: "Ylang Ylang",
    artist: "FKJ",
    subtitle: "Ylang Ylang",
    album: "Ylang Ylang",
    year: "2019",
    duration: 248,
    coverUrl: "https://images.unsplash.com/photo-1507874457470-277b37f47f21?w=500&q=80",
  },
];

const POPULAR_TRACKS: Track[] = [
  {
    id: "pop-1",
    number: "01",
    title: "Medicine",
    artist: "Bring Me The Horizon",
    album: "amo",
    year: "2019",
    duration: 227,
    coverUrl: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=500&q=80",
  },
  {
    id: "pop-2",
    number: "02",
    title: "Intentions ft. Quavo",
    artist: "Justin Bieber",
    album: "Changes",
    year: "2020",
    duration: 213,
    coverUrl: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=500&q=80",
  },
  {
    id: "pop-3",
    number: "03",
    title: "Happier",
    artist: "Marshmello, Bastille",
    album: "Happier",
    year: "2018",
    duration: 216,
    coverUrl: "https://images.unsplash.com/photo-1563089145-599997674d42?w=500&q=80",
  },
  {
    id: "pop-4",
    number: "04",
    title: "Takeaway",
    artist: "The Chainsmokers, ILLENIUM, Len...",
    album: "World War Joy",
    year: "2019",
    duration: 227,
    coverUrl: "https://images.unsplash.com/photo-1503899036084-c55cdd92da26?w=500&q=80",
  },
  {
    id: "pop-5",
    number: "05",
    title: "It Ain't Me",
    artist: "Kygo, Selena Gomez",
    album: "Stargazing",
    year: "2017",
    duration: 220,
    coverUrl: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=500&q=80",
  },
];

const ALL_TRACKS: Track[] = [HERO_TRACK, ...HOTTEST_TRACKS, ...POPULAR_TRACKS];

export default function App() {
  const { user, status: authStatus, logout } = useAuth();

  const [activeSection, setActiveSection] = useState<NavSection>("HOME");
  const [activeTab, setActiveTab] = useState<FeedTab>("TRENDS");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentTrackId, setCurrentTrackId] = useState("pop-1");
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(114);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<"OFF" | "ALL" | "ONE">("OFF");

  const currentTrack = useMemo(
    () => ALL_TRACKS.find((t) => t.id === currentTrackId) ?? POPULAR_TRACKS[0],
    [currentTrackId],
  );

  useScrobbler(currentTrack, currentTime, isPlaying);

  const nextSongs = useMemo(() => POPULAR_TRACKS.slice(1, 5), []);

  const filteredHottest = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return HOTTEST_TRACKS;
    return HOTTEST_TRACKS.filter(
      (t) => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q),
    );
  }, [searchQuery]);

  const filteredPopular = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return POPULAR_TRACKS.slice(0, 4);
    return POPULAR_TRACKS.filter(
      (t) => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q),
    );
  }, [searchQuery]);

  const handleSelectTrack = (track: Track) => {
    setCurrentTrackId(track.id);
    setCurrentTime(0);
    setIsPlaying(true);
  };

  const handleNext = useCallback(() => {
    const idx = ALL_TRACKS.findIndex((t) => t.id === currentTrackId);
    if (shuffle && ALL_TRACKS.length > 1) {
      let nextIdx = Math.floor(Math.random() * ALL_TRACKS.length);
      if (nextIdx === idx) nextIdx = (idx + 1) % ALL_TRACKS.length;
      setCurrentTrackId(ALL_TRACKS[nextIdx].id);
    } else {
      const nextIdx = (idx + 1) % ALL_TRACKS.length;
      setCurrentTrackId(ALL_TRACKS[nextIdx].id);
    }
    setCurrentTime(0);
  }, [currentTrackId, shuffle]);

  const handlePrev = () => {
    if (currentTime > 3) {
      setCurrentTime(0);
      return;
    }
    const idx = ALL_TRACKS.findIndex((t) => t.id === currentTrack.id);
    const prevIdx = idx === 0 ? ALL_TRACKS.length - 1 : idx - 1;
    setCurrentTrackId(ALL_TRACKS[prevIdx].id);
    setCurrentTime(0);
  };

  const cycleRepeat = () => {
    setRepeatMode((prev) => (prev === "OFF" ? "ALL" : prev === "ALL" ? "ONE" : "OFF"));
  };

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setTimeout(() => {
      const next = currentTime + 1;
      if (next < currentTrack.duration) {
        setCurrentTime(next);
      } else if (repeatMode === "ONE") {
        setCurrentTime(0);
      } else {
        handleNext();
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [isPlaying, currentTime, currentTrack.duration, repeatMode, handleNext]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.code === "Space") {
        e.preventDefault();
        setIsPlaying((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#12101c] text-slate-100">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onFocusSearch={() => setSearchOpen(true)}
        user={user}
        authStatus={authStatus}
        onLogin={() => window.location.assign(loginUrl)}
      />

      {activeSection === "RECENT" ? (
        <RecentView
          username={user?.username ?? null}
          authStatus={authStatus}
          onLogin={() => window.location.assign(loginUrl)}
        />
      ) : activeSection === "FRIENDS" ? (
        <FriendsView
          authStatus={authStatus}
          signedIn={user !== null}
          onLogin={() => window.location.assign(loginUrl)}
        />
      ) : (
        <MainView
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          searchOpen={searchOpen}
          onToggleSearch={setSearchOpen}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          heroTrack={HERO_TRACK}
          hottestTracks={filteredHottest}
          popularTracks={filteredPopular}
          currentTrack={currentTrack}
          isPlaying={isPlaying}
          onSelectTrack={handleSelectTrack}
          onPlayHero={() => {
            if (currentTrack.id === HERO_TRACK.id) {
              setIsPlaying((prev) => !prev);
            } else {
              handleSelectTrack(HERO_TRACK);
            }
          }}
          isAuthenticated={user !== null}
          onLogout={() => void logout()}
        />
      )}

      <PlayerPanel
        currentTrack={currentTrack}
        nextSongs={nextSongs}
        isPlaying={isPlaying}
        currentTime={currentTime}
        shuffle={shuffle}
        repeatMode={repeatMode}
        onTogglePlay={() => setIsPlaying((prev) => !prev)}
        onPrev={handlePrev}
        onNext={handleNext}
        onSeek={setCurrentTime}
        onToggleShuffle={() => setShuffle((prev) => !prev)}
        onCycleRepeat={cycleRepeat}
        onSelectTrack={handleSelectTrack}
      />
    </div>
  );
}
