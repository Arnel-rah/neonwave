import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useAuth } from "./auth/AuthContext";
import { MainView } from "./components/MainView";
import { PlayerPanel } from "./components/PlayerPanel";
import { Sidebar } from "./components/Sidebar";
import { useAudioEngine } from "./hooks/useAudioEngine";
import { loginUrl } from "./lib/api";
import { FriendsView } from "./profile/FriendsView";
import { RecentView } from "./profile/RecentView";
import { useScrobbler } from "./scrobbling/useScrobbler";
import type { FeedTab, NavSection, Track } from "./types/music";
import { importLocalFolder, revokeLocalUrls } from "./utils/localLibrary";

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
  const [engineError, setEngineError] = useState<string | null>(null);
  const [localTracks, setLocalTracks] = useState<Track[]>([]);
  const localUrlsRef = useRef<string[]>([]);

  const isLocalLibrary = localTracks.length > 0;
  const activeCatalog = useMemo(
    () => (isLocalLibrary ? localTracks : ALL_TRACKS),
    [isLocalLibrary, localTracks],
  );
  const activeHeroTrack = localTracks[0] ?? HERO_TRACK;

  const handleEngineError = useCallback((message: string) => {
    setEngineError(message);
  }, []);

  const engine = useAudioEngine({
    initialQueue: ALL_TRACKS,
    initialTrackId: "pop-1",
    onError: handleEngineError,
  });

  const selectTrack = engine.selectTrack;
  const togglePlay = engine.togglePlay;
  const currentTrack = engine.currentTrack ?? activeCatalog[0] ?? POPULAR_TRACKS[0];

  useScrobbler(engine.currentTrack, engine.currentTime, engine.isPlaying);

  useEffect(() => {
    return () => {
      revokeLocalUrls(localUrlsRef.current);
    };
  }, []);

  const filteredHottest = useMemo(() => {
    const source = isLocalLibrary ? localTracks : HOTTEST_TRACKS;
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? source.filter(
          (t) => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q),
        )
      : source;
    return isLocalLibrary ? list.slice(0, 4) : list;
  }, [isLocalLibrary, localTracks, searchQuery]);

  const filteredPopular = useMemo(() => {
    const source = isLocalLibrary ? localTracks : POPULAR_TRACKS;
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      return source.filter(
        (t) => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q),
      );
    }
    return isLocalLibrary ? localTracks.slice(4) : POPULAR_TRACKS.slice(0, 4);
  }, [isLocalLibrary, localTracks, searchQuery]);

  const handleImportFolder = useCallback(
    async (files: FileList) => {
      setEngineError(null);
      const { tracks, objectUrls } = await importLocalFolder(files);
      if (tracks.length === 0) {
        revokeLocalUrls(objectUrls);
        setEngineError("Aucun fichier audio compatible trouvé dans ce dossier.");
        return;
      }

      const previousUrls = localUrlsRef.current;
      localUrlsRef.current = objectUrls;
      setLocalTracks(tracks);
      selectTrack(tracks[0], tracks);
      revokeLocalUrls(previousUrls);
    },
    [selectTrack],
  );

  const handleSelectTrack = useCallback(
    (track: Track) => {
      setEngineError(null);
      selectTrack(track, activeCatalog);
    },
    [activeCatalog, selectTrack],
  );

  const handlePlayHero = useCallback(() => {
    setEngineError(null);
    if (engine.currentTrack?.id === activeHeroTrack.id) {
      togglePlay();
      return;
    }
    selectTrack(activeHeroTrack, activeCatalog);
  }, [activeCatalog, activeHeroTrack, engine.currentTrack?.id, selectTrack, togglePlay]);

  const togglePlayRef = useRef(togglePlay);
  useEffect(() => {
    togglePlayRef.current = togglePlay;
  }, [togglePlay]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || el?.isContentEditable) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.code === "Space") {
        e.preventDefault();
        togglePlayRef.current();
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
        onImportFolder={(files) => void handleImportFolder(files)}
        user={user}
        authStatus={authStatus}
        onLogin={() => window.location.assign(loginUrl)}
      />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {engineError && (
          <div
            role="status"
            className="mx-7 mt-4 flex items-center justify-between rounded-xl bg-amber-500/10 px-4 py-2 text-xs text-amber-200 shadow-[inset_2px_0_0_#fbbf24]"
          >
            <span>{engineError}</span>
            <button
              type="button"
              onClick={() => setEngineError(null)}
              className="cursor-pointer font-mono text-[11px] text-amber-300 hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="flex min-h-0 flex-1">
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
              heroTrack={activeHeroTrack}
              hottestTracks={filteredHottest}
              popularTracks={filteredPopular}
              currentTrack={currentTrack}
              isPlaying={engine.isPlaying}
              onSelectTrack={handleSelectTrack}
              onPlayHero={handlePlayHero}
              isAuthenticated={user !== null}
              onLogout={() => void logout()}
            />
          )}

          <PlayerPanel
            currentTrack={currentTrack}
            nextSongs={engine.nextSongs}
            isPlaying={engine.isPlaying}
            currentTime={engine.currentTime}
            duration={engine.duration}
            shuffle={engine.shuffle}
            repeatMode={engine.repeatMode}
            onTogglePlay={togglePlay}
            onPrev={engine.prev}
            onNext={engine.next}
            onSeek={engine.seek}
            onToggleShuffle={engine.toggleShuffle}
            onCycleRepeat={engine.cycleRepeat}
            onSelectTrack={handleSelectTrack}
          />
        </div>
      </div>
    </div>
  );
}
