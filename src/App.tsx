import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { AnimatePresence } from "framer-motion";

import { useAuth } from "./auth/AuthContext";
import { MainView } from "./components/MainView";
import { LoadingSignal } from "./components/ui/LoadingSignal";
import { BottomTabBar, MobileMoreSheet } from "./components/MobileNav";
import { MobileMiniPlayer, MobilePlayerSheet, PlayerPanel } from "./components/PlayerPanel";
import { Sidebar } from "./components/Sidebar";
import { useAudioEngine } from "./hooks/useAudioEngine";
import { readSharedPlaylistId } from "./library/discoverLink";
import { resolvePlayableTrack } from "./library/trackMapping";
import { useFavorites } from "./library/useFavorites";
import { usePlaylists } from "./library/usePlaylists";
import { api } from "./lib/api";
import { toTrackPayload } from "./scrobbling/api";
import { useScrobbler } from "./scrobbling/useScrobbler";
import type { PlaylistSummary } from "./types/library";
import type { NavSection, Track } from "./types/music";
import {
  hydratePersistedTracks,
  loadPersistedTracks,
  type PersistedTrackRecord,
  revokeObjectUrls,
  savePersistedTracks,
} from "./utils/libraryDb";
import { importLocalFolder, revokeLocalUrls } from "./utils/localLibrary";

const DiscoverView = lazy(() =>
  import("./library/DiscoverView").then((module) => ({ default: module.DiscoverView })),
);
const PlaylistsView = lazy(() =>
  import("./library/PlaylistsView").then((module) => ({ default: module.PlaylistsView })),
);
const SavedView = lazy(() =>
  import("./library/SavedView").then((module) => ({ default: module.SavedView })),
);
const FriendsView = lazy(() =>
  import("./profile/FriendsView").then((module) => ({ default: module.FriendsView })),
);
const RecentView = lazy(() =>
  import("./profile/RecentView").then((module) => ({ default: module.RecentView })),
);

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

function getRelativePath(file: File): string {
  if (
    "webkitRelativePath" in file &&
    typeof file.webkitRelativePath === "string" &&
    file.webkitRelativePath.length > 0
  ) {
    return file.webkitRelativePath;
  }
  return file.name;
}

export default function App({ active = true }: { active?: boolean }) {
  const { user, status: authStatus, logout } = useAuth();

  const [sharedPlaylistId, setSharedPlaylistId] = useState<number | null>(() =>
    readSharedPlaylistId(window.location.search),
  );
  const [activeSection, setActiveSection] = useState<NavSection>(() =>
    sharedPlaylistId !== null ? "BROWSE" : "HOME",
  );
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [mobilePlayerOpen, setMobilePlayerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [engineError, setEngineError] = useState<string | null>(null);
  const [localTracks, setLocalTracks] = useState<Track[]>([]);
  const localUrlsRef = useRef<string[]>([]);
  const hasUserInteractedRef = useRef(false);

  const isLocalLibrary = localTracks.length > 0;
  const activeCatalog = useMemo(
    () => (isLocalLibrary ? localTracks : ALL_TRACKS),
    [isLocalLibrary, localTracks],
  );

  const handleEngineError = useCallback((message: string) => {
    if (!hasUserInteractedRef.current && message.toLowerCase().includes("blocked")) {
      return;
    }
    setEngineError(message);
  }, []);

  const engine = useAudioEngine({
    initialQueue: ALL_TRACKS,
    initialTrackId: "pop-1",
    onError: handleEngineError,
  });

  const { selectTrack, togglePlay, syncCatalog, playNext, enqueue, removeAt, audioElement } =
    engine;
  const currentTrack = engine.currentTrack ?? activeCatalog[0] ?? POPULAR_TRACKS[0];
  const handleRemoveQueueItem = useCallback(
    (idx: number) => removeAt(engine.currentIndex + 1 + idx),
    [engine.currentIndex, removeAt],
  );

  useScrobbler(engine.currentTrack, engine.currentTime, engine.isPlaying);

  const favorites = useFavorites(user?.id ?? null);
  const playlists = usePlaylists(user?.id ?? null);
  const { refresh: refreshPlaylists } = playlists;
  const { toggle: toggleFavorite } = favorites;

  useEffect(() => {
    let active = true;
    let revokeTimer: number | undefined;

    void (async () => {
      try {
        const records = await loadPersistedTracks();
        if (!active || records.length === 0) return;

        const { tracks: hydratedTracks, objectUrls: createdUrls } = hydratePersistedTracks(records);

        if (!active) {
          revokeObjectUrls(createdUrls);
          return;
        }

        if (hydratedTracks.length === 0) {
          revokeObjectUrls(createdUrls);
          return;
        }

        const previousUrls = localUrlsRef.current;
        localUrlsRef.current = createdUrls;
        setLocalTracks(hydratedTracks);
        syncCatalog(hydratedTracks, hydratedTracks[0]?.id);

        revokeTimer = window.setTimeout(() => {
          revokeObjectUrls(previousUrls);
        }, 250);
      } catch {
        throw new Error("Not implemented");
      }
    })();

    return () => {
      active = false;
      if (revokeTimer !== undefined) {
        window.clearTimeout(revokeTimer);
      }
      revokeObjectUrls(localUrlsRef.current);
      localUrlsRef.current = [];
    };
  }, [syncCatalog]);

  const handleImportFolder = useCallback(
    async (files: FileList) => {
      hasUserInteractedRef.current = true;
      setEngineError(null);

      const { tracks, objectUrls, sourceFiles, coverBlobs } = await importLocalFolder(files);
      if (tracks.length === 0) {
        revokeLocalUrls(objectUrls);
        setEngineError("Aucun fichier audio compatible trouvé dans ce dossier.");
        return;
      }

      const previousUrls = localUrlsRef.current;
      localUrlsRef.current = objectUrls;
      setLocalTracks(tracks);

      const firstPlayable = tracks.find((t) => Boolean(t.audioUrl)) ?? tracks[0];
      if (firstPlayable?.audioUrl) {
        selectTrack(firstPlayable, tracks, true);
      } else {
        syncCatalog(tracks, tracks[0]?.id);
      }

      window.setTimeout(() => {
        revokeObjectUrls(previousUrls);
      }, 250);

      const now = Date.now();
      const records: PersistedTrackRecord[] = [];

      for (let i = 0; i < tracks.length; i += 1) {
        const track = tracks[i];
        const matchedFile = sourceFiles[i];

        if (!matchedFile || matchedFile.size === 0) continue;

        records.push({
          id: track.id,
          title: track.title,
          artist: track.artist,
          album: track.album,
          subtitle: track.subtitle,
          number: track.number,
          year: track.year,
          duration: track.duration,
          relativePath: getRelativePath(matchedFile),
          size: matchedFile.size,
          lastModified: matchedFile.lastModified,
          file: matchedFile,
          fileName: matchedFile.name,
          fileType: matchedFile.type,
          coverBlob: coverBlobs[i],
          importedAt: now + i,
        });
      }

      if (records.length > 0) {
        try {
          await savePersistedTracks(records);
        } catch {
          setEngineError("La bibliothèque locale n'a pas pu être sauvegardée.");
        }
      }
    },
    [selectTrack, syncCatalog],
  );

  const handlePlayLibraryQueue = useCallback(
    (tracks: Track[], startIndex = 0) => {
      hasUserInteractedRef.current = true;
      setEngineError(null);

      const resolved = tracks.map((track) => resolvePlayableTrack(track, activeCatalog));
      const start = resolved[startIndex];
      if (!start) return;

      if (!start.audioUrl) {
        setEngineError("Source audio indisponible : importez un dossier local pour lire ce titre.");
        return;
      }

      selectTrack(start, resolved, true);
    },
    [activeCatalog, selectTrack],
  );

  const handleToggleFavorite = useCallback(() => {
    void toggleFavorite(currentTrack);
  }, [currentTrack, toggleFavorite]);

  const handleSharedPlaylistConsumed = useCallback(() => {
    setSharedPlaylistId(null);
  }, []);

  const handleAddToPlaylist = useCallback(
    async (playlistId: number): Promise<boolean> => {
      try {
        await api<{ track_id: number; added: boolean }>(`/playlists/${playlistId}/tracks`, {
          method: "POST",
          body: JSON.stringify({ track: toTrackPayload(currentTrack) }),
        });
        refreshPlaylists();
        return true;
      } catch {
        return false;
      }
    },
    [currentTrack, refreshPlaylists],
  );

  const handleCreatePlaylistWithTrack = useCallback(
    async (name: string): Promise<boolean> => {
      try {
        const created = await api<PlaylistSummary>("/playlists", {
          method: "POST",
          body: JSON.stringify({ name }),
        });
        await api<{ track_id: number }>(`/playlists/${created.id}/tracks`, {
          method: "POST",
          body: JSON.stringify({ track: toTrackPayload(currentTrack) }),
        });
        refreshPlaylists();
        return true;
      } catch {
        refreshPlaylists();
        return false;
      }
    },
    [currentTrack, refreshPlaylists],
  );

  const handleSelectTrack = useCallback(
    (track: Track) => {
      hasUserInteractedRef.current = true;
      setEngineError(null);

      if (!track.audioUrl) {
        setEngineError("Source audio indisponible : importez un dossier local pour lire ce titre.");
        return;
      }

      selectTrack(track, activeCatalog, true);
    },
    [activeCatalog, selectTrack],
  );

  const handlePlayHero = useCallback(() => {
    hasUserInteractedRef.current = true;
    setEngineError(null);

    if (!currentTrack.audioUrl) {
      setEngineError("Source audio indisponible : importez un dossier local pour lire ce titre.");
      return;
    }

    if (engine.currentTrack?.id === currentTrack.id) {
      const isAudioPlaying = engine.isPlaying || Boolean(audioElement && !audioElement.paused);
      if (!isAudioPlaying) {
        togglePlay();
      }
      return;
    }
    selectTrack(currentTrack, activeCatalog, true);
  }, [
    activeCatalog,
    audioElement,
    currentTrack,
    engine.currentTrack?.id,
    engine.isPlaying,
    selectTrack,
    togglePlay,
  ]);

  const togglePlayRef = useRef(togglePlay);
  useEffect(() => {
    togglePlayRef.current = togglePlay;
  }, [togglePlay]);

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || el?.isContentEditable) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.code === "Space") {
        e.preventDefault();
        hasUserInteractedRef.current = true;
        togglePlayRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active]);

  const handlePlayerTogglePlay = () => {
    hasUserInteractedRef.current = true;
    togglePlay();
  };

  const handlePlayerPrev = () => {
    hasUserInteractedRef.current = true;
    engine.prev();
  };

  const handlePlayerNext = () => {
    hasUserInteractedRef.current = true;
    engine.next();
  };

  const playerProps = {
    currentTrack,
    nextSongs: engine.nextSongs,
    isPlaying: engine.isPlaying,
    currentTime: engine.currentTime,
    duration: engine.duration,
    audioElement,
    shuffle: engine.shuffle,
    repeatMode: engine.repeatMode,
    onTogglePlay: handlePlayerTogglePlay,
    onPrev: handlePlayerPrev,
    onNext: handlePlayerNext,
    onSeek: engine.seek,
    onToggleShuffle: engine.toggleShuffle,
    onCycleRepeat: engine.cycleRepeat,
    onSelectTrack: handleSelectTrack,
    onPlayNext: playNext,
    onEnqueue: enqueue,
    onRemoveQueueItem: handleRemoveQueueItem,
    isFavorite: favorites.isFavorite(currentTrack),
    favoriteDisabled: user === null,
    onToggleFavorite: handleToggleFavorite,
    playlists: playlists.items,
    playlistsDisabled: user === null,
    onAddToPlaylist: handleAddToPlaylist,
    onCreatePlaylistWithTrack: handleCreatePlaylistWithTrack,
  };

  return (
    <div className="app-canvas text-ink relative isolate flex h-dvh w-full overflow-hidden">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        user={user}
        authStatus={authStatus}
        onLogin={() => window.location.assign("/login")}
      />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {engineError && (
          <div
            role="status"
            className="border-danger bg-danger-soft text-danger mx-3 mt-3 flex items-center justify-between gap-3 border px-4 py-2.5 font-mono text-[14px] sm:mx-6 sm:mt-4"
          >
            <span>{engineError}</span>
            <button
              type="button"
              onClick={() => setEngineError(null)}
              className="text-danger focus-visible:outline-accent cursor-pointer rounded-none font-mono text-[13px] font-bold tracking-[0.16em] uppercase hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          <Suspense
            fallback={
              <div className="flex min-w-0 flex-1 items-center justify-center">
                <LoadingSignal label="Loading signal" className="text-accent" />
              </div>
            }
          >
            {activeSection === "RECENT" ? (
              <RecentView
                username={user?.username ?? null}
                authStatus={authStatus}
                onLogin={() => window.location.assign("/login")}
                localTracks={localTracks}
              />
            ) : activeSection === "FRIENDS" ? (
              <FriendsView
                authStatus={authStatus}
                signedIn={user !== null}
                onLogin={() => window.location.assign("/login")}
              />
            ) : activeSection === "BROWSE" ? (
              <DiscoverView
                currentTrack={currentTrack}
                onPlayQueue={handlePlayLibraryQueue}
                initialPlaylistId={sharedPlaylistId}
                onInitialPlaylistConsumed={handleSharedPlaylistConsumed}
                hasLocalLibrary={localTracks.length > 0}
              />
            ) : activeSection === "PLAYLISTS" ? (
              <PlaylistsView
                authStatus={authStatus}
                signedIn={user !== null}
                onLogin={() => window.location.assign("/login")}
                playlists={playlists}
                currentTrack={currentTrack}
                catalog={activeCatalog}
                onPlayQueue={handlePlayLibraryQueue}
              />
            ) : activeSection === "SAVED" ? (
              <SavedView
                authStatus={authStatus}
                signedIn={user !== null}
                onLogin={() => window.location.assign("/login")}
                favorites={favorites}
                currentTrack={currentTrack}
                onPlayQueue={handlePlayLibraryQueue}
              />
            ) : (
              <MainView
                active={active}
                searchOpen={searchOpen}
                onToggleSearch={setSearchOpen}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                searchableTracks={activeCatalog}
                isPlaying={engine.isPlaying}
                onSelectTrack={handleSelectTrack}
                onPlayHero={handlePlayHero}
                userName={user ? (user.display_name ?? user.username) : null}
                isAuthenticated={user !== null}
                authStatus={authStatus}
                onLogin={() => window.location.assign("/login")}
                onOpenFriends={() => setActiveSection("FRIENDS")}
                onLogout={() => void logout()}
                onImportFolder={(files) => void handleImportFolder(files)}
                volume={engine.volume}
                muted={engine.muted}
                shuffle={engine.shuffle}
                repeatMode={engine.repeatMode}
                onVolumeChange={engine.setVolume}
                onToggleMute={engine.toggleMute}
                onToggleShuffle={engine.toggleShuffle}
                onCycleRepeat={engine.cycleRepeat}
              />
            )}
          </Suspense>

          <PlayerPanel {...playerProps} />
        </div>

        <div
          aria-hidden={mobilePlayerOpen || undefined}
          className="relative z-30 shrink-0 lg:hidden"
        >
          <MobileMiniPlayer
            currentTrack={currentTrack}
            isPlaying={engine.isPlaying}
            currentTime={engine.currentTime}
            duration={engine.duration}
            onTogglePlay={handlePlayerTogglePlay}
            onNext={handlePlayerNext}
            onOpen={() => {
              setMobileMoreOpen(false);
              setMobilePlayerOpen(true);
            }}
          />
          <BottomTabBar
            activeSection={activeSection}
            moreOpen={mobileMoreOpen}
            onSelectSection={(section) => {
              setActiveSection(section);
              setMobileMoreOpen(false);
            }}
            onOpenMore={() => setMobileMoreOpen(true)}
          />
        </div>
      </div>

      <AnimatePresence>
        {mobileMoreOpen && (
          <MobileMoreSheet
            onClose={() => setMobileMoreOpen(false)}
            activeSection={activeSection}
            onSelectSection={setActiveSection}
            user={user}
            authStatus={authStatus}
            onLogin={() => window.location.assign("/login")}
            onLogout={() => {
              void logout();
              setMobileMoreOpen(false);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {mobilePlayerOpen && (
          <MobilePlayerSheet {...playerProps} onClose={() => setMobilePlayerOpen(false)} />
        )}
      </AnimatePresence>
    </div>
  );
}
