import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useAuth } from "./auth/AuthContext";
import { MainView } from "./components/MainView";
import { PlayerPanel } from "./components/PlayerPanel";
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
import type { FeedTab, NavSection, Track } from "./types/music";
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

async function blobUrlToBlob(url: string | undefined): Promise<Blob | undefined> {
  if (!url || !url.startsWith("blob:")) return undefined;
  try {
    const res = await fetch(url);
    if (!res.ok) return undefined;
    return await res.blob();
  } catch {
    return undefined;
  }
}

export default function App() {
  const { user, status: authStatus, logout } = useAuth();

  const [sharedPlaylistId, setSharedPlaylistId] = useState<number | null>(() =>
    readSharedPlaylistId(window.location.search),
  );
  const [activeSection, setActiveSection] = useState<NavSection>(() =>
    sharedPlaylistId !== null ? "BROWSE" : "HOME",
  );
  const [activeTab, setActiveTab] = useState<FeedTab>("TRENDS");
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
      hasUserInteractedRef.current = true;
      setEngineError(null);

      const { tracks, objectUrls, sourceFiles } = await importLocalFolder(files);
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

        const coverBlob = await blobUrlToBlob(track.coverUrl);
        const fileData = await matchedFile.arrayBuffer();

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
          fileData,
          fileName: matchedFile.name,
          fileType: matchedFile.type,
          coverBlob,
          importedAt: now + i,
        });
      }

      if (records.length > 0) {
        try {
          await savePersistedTracks(records);
        } catch {
          throw new Error("Not implemented");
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
  }, []);

  return (
    <div className="relative isolate flex h-screen w-screen overflow-hidden bg-[#12101c] text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute -top-40 -left-32 h-[28rem] w-[28rem] rounded-full bg-[#38bdf8]/10 blur-[120px]" />
        <div className="absolute -right-28 -bottom-40 h-[30rem] w-[30rem] rounded-full bg-[#e879f9]/10 blur-[130px]" />
      </div>

      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onFocusSearch={() => setSearchOpen(true)}
        onImportFolder={(files) => void handleImportFolder(files)}
        user={user}
        authStatus={authStatus}
        onLogin={() => window.location.assign("/login")}
      />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {engineError && (
          <div
            role="status"
            className="mx-7 mt-4 flex items-center justify-between gap-3 rounded-xl bg-amber-500/10 px-4 py-2 text-xs text-amber-200 shadow-[inset_2px_0_0_#fbbf24] ring-1 ring-amber-400/20"
          >
            <span>{engineError}</span>
            <button
              type="button"
              onClick={() => setEngineError(null)}
              className="cursor-pointer rounded font-mono text-[11px] text-amber-300 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="flex min-h-0 flex-1">
          <Suspense
            fallback={
              <div
                role="status"
                className="flex min-w-0 flex-1 items-center justify-center font-mono text-xs tracking-[0.18em] text-slate-400 uppercase"
              >
                Loading…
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
                activeTab={activeTab}
                onSelectTab={setActiveTab}
                searchOpen={searchOpen}
                onToggleSearch={setSearchOpen}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                heroTrack={currentTrack}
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
          </Suspense>

          <PlayerPanel
            currentTrack={currentTrack}
            nextSongs={engine.nextSongs}
            isPlaying={engine.isPlaying}
            currentTime={engine.currentTime}
            duration={engine.duration}
            audioElement={engine.audioElement}
            shuffle={engine.shuffle}
            repeatMode={engine.repeatMode}
            onTogglePlay={() => {
              hasUserInteractedRef.current = true;
              togglePlay();
            }}
            onPrev={() => {
              hasUserInteractedRef.current = true;
              engine.prev();
            }}
            onNext={() => {
              hasUserInteractedRef.current = true;
              engine.next();
            }}
            onSeek={engine.seek}
            onToggleShuffle={engine.toggleShuffle}
            onCycleRepeat={engine.cycleRepeat}
            onSelectTrack={handleSelectTrack}
            onPlayNext={playNext}
            onEnqueue={enqueue}
            onRemoveQueueItem={(idx) => removeAt(engine.currentIndex + 1 + idx)}
            isFavorite={favorites.isFavorite(currentTrack)}
            favoriteDisabled={user === null}
            onToggleFavorite={handleToggleFavorite}
            playlists={playlists.items}
            playlistsDisabled={user === null}
            onAddToPlaylist={handleAddToPlaylist}
            onCreatePlaylistWithTrack={handleCreatePlaylistWithTrack}
          />
        </div>
      </div>
    </div>
  );
}
