import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Download,
  Globe,
  Lock,
  Pencil,
  Play,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";

import type { AuthStatus } from "../auth/AuthContext";
import { Button } from "../components/ui/Button";
import { IconButton } from "../components/ui/IconButton";
import { downloadM3u, formatM3u, matchM3uToTracks, parseM3u } from "../library/m3u";
import { playlistTrackToTrack, trackKey } from "../library/trackMapping";
import type { PlaylistsState } from "../library/usePlaylists";
import { ApiError, api } from "../lib/api";
import { Cover } from "../profile/Cover";
import { useApi } from "../profile/useApi";
import { toTrackPayload } from "../scrobbling/api";
import type { PlaylistDetail } from "../types/library";
import type { Track } from "../types/music";
import { formatDuration } from "../utils/player";

interface PlaylistsViewProps {
  authStatus: AuthStatus;
  signedIn: boolean;
  onLogin: () => void;
  playlists: PlaylistsState;
  currentTrack: Track;
  catalog: Track[];
  onPlayQueue: (tracks: Track[], startIndex?: number) => void;
}

interface PlaylistDetailPanelProps {
  playlistId: number;
  onBack: () => void;
  playlists: PlaylistsState;
  currentTrack: Track;
  catalog: Track[];
  onPlayQueue: (tracks: Track[], startIndex?: number) => void;
}

function describePlaylistError(error: Error): string {
  if (error instanceof ApiError) {
    if (error.status === 403) return "You do not have access to this playlist.";
    if (error.status === 404) return "Playlist not found.";
  }
  return "Could not load this playlist. Please try again.";
}

function PlaylistDetailPanel({
  playlistId,
  onBack,
  playlists,
  currentTrack,
  catalog,
  onPlayQueue,
}: PlaylistDetailPanelProps) {
  const [refreshToken, setRefreshToken] = useState(0);
  const { data, error, loading } = useApi<PlaylistDetail>(`/playlists/${playlistId}`, refreshToken);
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const detailTracks = useMemo(() => (data ? data.tracks.map(playlistTrackToTrack) : []), [data]);
  const currentKey = trackKey(currentTrack);

  function reload() {
    setRefreshToken((value) => value + 1);
    playlists.refresh();
  }

  async function handleAddCurrent() {
    if (!data || busy !== null) return;
    setBusy("add-current");
    setActionError(null);
    setFeedback(null);
    try {
      const result = await api<{ added: boolean }>(`/playlists/${playlistId}/tracks`, {
        method: "POST",
        body: JSON.stringify({ track: toTrackPayload(currentTrack) }),
      });
      setFeedback(
        result.added
          ? `Added "${currentTrack.title}" to this playlist.`
          : `"${currentTrack.title}" is already in this playlist.`,
      );
      reload();
    } catch {
      setActionError("Could not add the current track.");
    } finally {
      setBusy(null);
    }
  }

  async function handleRemoveTrack(trackId: number) {
    if (busy !== null) return;
    setBusy(`remove:${trackId}`);
    setActionError(null);
    try {
      await api<void>(`/playlists/${playlistId}/tracks/${trackId}`, { method: "DELETE" });
      reload();
    } catch {
      setActionError("Could not remove that track.");
    } finally {
      setBusy(null);
    }
  }

  async function handleMoveTrack(index: number, direction: -1 | 1) {
    if (!data || busy !== null) return;
    const target = index + direction;
    if (target < 0 || target >= data.tracks.length) return;

    const orderedIds = data.tracks.map((track) => track.id);
    const moved = orderedIds[index];
    orderedIds[index] = orderedIds[target];
    orderedIds[target] = moved;

    setBusy("reorder");
    setActionError(null);
    try {
      await api<void>(`/playlists/${playlistId}/order`, {
        method: "PUT",
        body: JSON.stringify({ track_ids: orderedIds }),
      });
      reload();
    } catch {
      setActionError("Could not reorder the playlist.");
    } finally {
      setBusy(null);
    }
  }

  async function handleToggleVisibility() {
    if (!data || busy !== null) return;
    setBusy("visibility");
    setActionError(null);
    const updated = await playlists.update(playlistId, { is_public: !data.is_public });
    setBusy(null);
    if (updated) {
      setRefreshToken((value) => value + 1);
      setFeedback(updated.is_public ? "Playlist is now public." : "Playlist is now private.");
    } else {
      setActionError("Could not update playlist visibility.");
    }
  }

  function startRename() {
    if (!data) return;
    setNameDraft(data.name);
    setEditingName(true);
    setActionError(null);
  }

  async function handleRename(event: FormEvent) {
    event.preventDefault();
    if (!data || busy !== null) return;
    const trimmed = nameDraft.trim();
    if (!trimmed || trimmed === data.name) {
      setEditingName(false);
      return;
    }
    setBusy("rename");
    setActionError(null);
    const updated = await playlists.update(playlistId, { name: trimmed });
    setBusy(null);
    if (updated) {
      setEditingName(false);
      setRefreshToken((value) => value + 1);
    } else {
      setActionError("Could not rename the playlist.");
    }
  }

  async function handleDelete() {
    if (busy !== null) return;
    setBusy("delete");
    setActionError(null);
    const ok = await playlists.remove(playlistId);
    setBusy(null);
    if (ok) {
      onBack();
    } else {
      setActionError("Could not delete the playlist.");
    }
  }

  function handleExport() {
    if (!data) return;
    downloadM3u(data.name, formatM3u(detailTracks));
  }

  async function handleM3uChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !data) return;

    setActionError(null);
    setFeedback(null);

    let text: string;
    try {
      text = await file.text();
    } catch {
      setActionError("Could not read that M3U file.");
      return;
    }

    const entries = parseM3u(text);
    if (entries.length === 0) {
      setFeedback("No tracks found in that M3U file.");
      return;
    }

    const matched = matchM3uToTracks(entries, catalog);
    if (matched.length === 0) {
      setFeedback("No tracks from that file matched your library.");
      return;
    }
    if (matched.length > 200) {
      setActionError("M3U import is limited to 200 tracks at a time.");
      return;
    }

    setBusy("import");
    try {
      const result = await api<{ added: number; skipped: number }>(
        `/playlists/${playlistId}/import`,
        {
          method: "POST",
          body: JSON.stringify({ tracks: matched.map(toTrackPayload) }),
        },
      );
      reload();
      const parts = [`Imported ${result.added} ${result.added === 1 ? "track" : "tracks"}`];
      if (result.skipped > 0) parts.push(`${result.skipped} already in the playlist`);
      if (entries.length > matched.length) {
        parts.push(`${entries.length - matched.length} not found in your library`);
      }
      setFeedback(`${parts.join(", ")}.`);
    } catch {
      setActionError("Could not import that playlist.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <main className="h-full min-w-0 flex-1 space-y-5 overflow-y-auto bg-transparent px-7 py-6 font-sans">
      <button
        type="button"
        onClick={onBack}
        className="text-muted hover:text-accent inline-flex cursor-pointer items-center gap-1.5 font-mono text-[12px] font-bold tracking-[0.2em] uppercase transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        All playlists
      </button>

      {loading && !data && (
        <div aria-hidden="true" className="border-line bg-subtle h-44 animate-pulse border-2" />
      )}

      {error && !data && (
        <p
          role="alert"
          className="border-danger bg-danger-soft text-danger border px-4 py-3 font-mono text-xs"
        >
          {describePlaylistError(error)}
        </p>
      )}

      {data && (
        <>
          <header className="cyber-panel cyber-frame border-line rounded-none border-2 p-5">
            <div className="flex flex-wrap items-center gap-5">
              <Cover
                url={data.cover_url}
                alt={data.name}
                className="border-magenta h-24 w-24 border-2 shadow-[8px_8px_0_0_rgba(255,43,214,0.28)]"
              />
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-accent font-mono text-[12px] font-bold tracking-[0.24em] uppercase">
                  // Personal tape
                </p>
                {editingName ? (
                  <form onSubmit={handleRename} className="flex flex-wrap items-center gap-2">
                    <input
                      autoFocus
                      value={nameDraft}
                      onChange={(event) => setNameDraft(event.target.value)}
                      maxLength={100}
                      aria-label="Playlist name"
                      className="border-line bg-page text-ink focus:border-accent font-display min-w-0 flex-1 rounded-none border-2 px-2.5 py-1.5 text-lg font-bold outline-none"
                    />
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      disabled={busy !== null || !nameDraft.trim()}
                    >
                      Save
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditingName(false);
                        setNameDraft("");
                      }}
                    >
                      Cancel
                    </Button>
                  </form>
                ) : (
                  <div className="flex items-center gap-2">
                    <h1 className="chromatic-text text-ink font-display truncate text-2xl font-black tracking-tight uppercase">
                      {data.name}
                    </h1>
                    <IconButton
                      aria-label="Rename playlist"
                      title="Rename"
                      className="p-1.5"
                      onClick={startRename}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </IconButton>
                  </div>
                )}
                <p className="text-muted font-mono text-[13px] leading-relaxed">
                  {data.description || "No description"}
                </p>
                <p className="text-muted flex items-center gap-1.5 font-mono text-[12px] tracking-wider uppercase">
                  {data.is_public ? (
                    <Globe className="text-accent h-3 w-3" />
                  ) : (
                    <Lock className="text-magenta h-3 w-3" />
                  )}
                  <span>
                    {data.track_count} {data.track_count === 1 ? "track" : "tracks"}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{data.is_public ? "Public" : "Private"}</span>
                </p>
              </div>
            </div>
          </header>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              disabled={detailTracks.length === 0}
              onClick={() => onPlayQueue(detailTracks, 0)}
            >
              <Play className="mr-1.5 h-3.5 w-3.5 fill-current" />
              Play all
            </Button>
            <Button
              variant="surface"
              size="sm"
              disabled={busy !== null}
              onClick={() => void handleAddCurrent()}
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Add current track
            </Button>
            <Button
              variant="surface"
              size="sm"
              disabled={detailTracks.length === 0}
              onClick={handleExport}
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Export M3U
            </Button>
            <Button
              variant="surface"
              size="sm"
              disabled={busy !== null}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="mr-1.5 h-3.5 w-3.5" />
              {busy === "import" ? "Importing…" : "Import M3U"}
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".m3u,.m3u8,audio/x-mpegurl,text/plain"
              className="hidden"
              onChange={(event) => void handleM3uChange(event)}
            />
            <Button
              variant="surface"
              size="sm"
              disabled={busy !== null}
              aria-pressed={data.is_public}
              onClick={() => void handleToggleVisibility()}
            >
              {data.is_public ? (
                <Globe className="mr-1.5 h-3.5 w-3.5" />
              ) : (
                <Lock className="mr-1.5 h-3.5 w-3.5" />
              )}
              {data.is_public ? "Public" : "Private"}
            </Button>

            {confirmDelete ? (
              <span className="ml-auto flex items-center gap-1.5">
                <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                  Cancel
                </Button>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void handleDelete()}
                  className="cyber-cut border-danger/60 bg-danger-soft text-danger hover:border-danger inline-flex min-h-8 cursor-pointer items-center gap-1.5 border px-3.5 font-mono text-[13px] font-bold tracking-[0.1em] uppercase transition-colors hover:bg-[#4a1024] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Confirm delete
                </button>
              </span>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                className="hover:text-danger ml-auto"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                Delete
              </Button>
            )}
          </div>

          {feedback && (
            <p
              role="status"
              className="border-accent bg-accent-soft text-ink border px-4 py-2.5 font-mono text-[13px]"
            >
              {feedback}
            </p>
          )}
          {actionError && (
            <p
              role="alert"
              className="border-danger bg-danger-soft text-danger border px-4 py-2.5 font-mono text-[13px]"
            >
              {actionError}
            </p>
          )}

          {data.tracks.length === 0 ? (
            <div className="border-line bg-surface/60 border-2 border-dashed px-5 py-10 text-center">
              <p className="text-ink font-display text-sm font-bold tracking-wider uppercase">
                This playlist is empty
              </p>
              <p className="text-muted mt-1 font-mono text-[12px]">
                Add the current track or import an M3U file to get started.
              </p>
            </div>
          ) : (
            <ol className="space-y-1">
              {data.tracks.map((item, index) => {
                const isCurrent = trackKey(item) === currentKey;
                return (
                  <li
                    key={item.id}
                    className={`group flex items-center gap-2 rounded-none border-l-2 px-2 py-2 transition-colors ${
                      isCurrent
                        ? "border-accent bg-accent-soft"
                        : "hover:bg-subtle border-transparent"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onPlayQueue(detailTracks, index)}
                      className="focus-visible:ring-accent/50 flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left focus:outline-none focus-visible:ring-2"
                    >
                      <span className="text-muted w-6 shrink-0 text-center text-xs tabular-nums">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <Cover url={item.cover_url} alt={item.title} className="h-10 w-10" />
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block truncate text-sm font-semibold ${
                            isCurrent ? "text-accent" : "text-ink"
                          }`}
                        >
                          {item.title}
                        </span>
                        <span className="text-muted block truncate text-xs">
                          {item.artist}
                          {item.album ? ` · ${item.album}` : ""}
                        </span>
                      </span>
                      <span className="text-muted shrink-0 text-xs tabular-nums">
                        {formatDuration(item.duration_s)}
                      </span>
                    </button>

                    <div className="flex shrink-0 items-center gap-0.5 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                      <IconButton
                        aria-label={`Move ${item.title} up`}
                        title="Move up"
                        className="p-1.5 disabled:cursor-not-allowed disabled:opacity-30"
                        disabled={index === 0 || busy !== null}
                        onClick={() => void handleMoveTrack(index, -1)}
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </IconButton>
                      <IconButton
                        aria-label={`Move ${item.title} down`}
                        title="Move down"
                        className="p-1.5 disabled:cursor-not-allowed disabled:opacity-30"
                        disabled={index === data.tracks.length - 1 || busy !== null}
                        onClick={() => void handleMoveTrack(index, 1)}
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </IconButton>
                      <IconButton
                        aria-label={`Remove ${item.title} from playlist`}
                        title="Remove from playlist"
                        className="hover:text-danger p-1.5 disabled:cursor-not-allowed disabled:opacity-30"
                        disabled={busy !== null}
                        onClick={() => void handleRemoveTrack(item.id)}
                      >
                        <X className="h-3.5 w-3.5" />
                      </IconButton>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </>
      )}
    </main>
  );
}

export function PlaylistsView({
  authStatus,
  signedIn,
  onLogin,
  playlists,
  currentTrack,
  catalog,
  onPlayQueue,
}: PlaylistsViewProps) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    if (!name.trim() || submitting) return;
    setSubmitting(true);
    setFormError(null);
    const created = await playlists.create(name, description, isPublic);
    setSubmitting(false);
    if (!created) {
      setFormError("Could not create playlist. Please try again.");
      return;
    }
    setName("");
    setDescription("");
    setIsPublic(true);
    setCreating(false);
    setSelectedId(created.id);
  }

  if (selectedId !== null) {
    return (
      <PlaylistDetailPanel
        key={selectedId}
        playlistId={selectedId}
        onBack={() => setSelectedId(null)}
        playlists={playlists}
        currentTrack={currentTrack}
        catalog={catalog}
        onPlayQueue={onPlayQueue}
      />
    );
  }

  return (
    <main className="h-full min-w-0 flex-1 space-y-6 overflow-y-auto bg-transparent px-7 py-6 font-sans">
      <header className="border-line flex flex-wrap items-end justify-between gap-3 border-b pb-3">
        <div className="space-y-1">
          <p className="text-magenta font-mono text-[12px] font-bold tracking-[0.28em] uppercase">
            // Personal tapes
          </p>
          <div className="flex items-baseline gap-3">
            <h1 className="chromatic-text text-ink font-display text-[22px] font-black tracking-tight uppercase">
              Playlists
            </h1>
            <span className="text-muted font-mono text-[12px] font-medium tracking-[0.2em] uppercase">
              Your collection
            </span>
          </div>
        </div>
        {signedIn && (
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setCreating((previous) => !previous);
              setFormError(null);
            }}
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            {creating ? "Close" : "New playlist"}
          </Button>
        )}
      </header>

      {authStatus === "loading" ? (
        <div aria-hidden="true" className="border-line bg-subtle h-24 animate-pulse border-2" />
      ) : !signedIn ? (
        <div className="cyber-panel cyber-frame border-line space-y-3 border-2 p-5">
          <p className="text-muted font-mono text-[13px]">
            Sign in to create playlists and sync them with your account.
          </p>
          <Button variant="primary" size="sm" onClick={onLogin}>
            Sign in
          </Button>
        </div>
      ) : (
        <>
          {creating && (
            <form
              onSubmit={handleCreate}
              className="border-line bg-surface/80 space-y-3 border-2 p-4"
            >
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
                <input
                  autoFocus
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={100}
                  placeholder="Playlist name"
                  aria-label="Playlist name"
                  className="border-line bg-page text-ink placeholder:text-faint focus:border-accent rounded-none border-2 px-3 py-2 font-mono text-xs outline-none"
                />
                <input
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  maxLength={500}
                  placeholder="Description (optional)"
                  aria-label="Playlist description"
                  className="border-line bg-page text-ink placeholder:text-faint focus:border-accent rounded-none border-2 px-3 py-2 font-mono text-xs outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="text-ink-2 flex cursor-pointer items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={isPublic}
                    onChange={(event) => setIsPublic(event.target.checked)}
                    className="accent-accent"
                  />
                  Public playlist
                </label>
                <div className="flex gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setCreating(false);
                      setFormError(null);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={!name.trim() || submitting}
                  >
                    {submitting ? "Creating…" : "Create playlist"}
                  </Button>
                </div>
              </div>
              {formError && (
                <p role="alert" className="text-danger text-xs">
                  {formError}
                </p>
              )}
            </form>
          )}

          {playlists.error && (
            <p
              role="alert"
              className="border-danger bg-danger-soft text-danger border px-4 py-3 font-mono text-xs"
            >
              {playlists.error}
            </p>
          )}

          {playlists.loading && playlists.items.length === 0 ? (
            <div aria-hidden="true" className="grid gap-3 sm:grid-cols-2">
              {[0, 1, 2, 3].map((index) => (
                <div key={index} className="border-line bg-subtle h-22 animate-pulse border-2" />
              ))}
            </div>
          ) : playlists.items.length === 0 ? (
            <div className="border-line bg-surface/60 border-2 border-dashed px-5 py-10 text-center">
              <p className="text-ink font-display text-sm font-bold tracking-wider uppercase">
                No playlists yet
              </p>
              <p className="text-muted mt-1 font-mono text-[12px]">
                Create your first playlist, then add tracks from the player.
              </p>
            </div>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {playlists.items.map((playlist) => (
                <li key={playlist.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(playlist.id)}
                    className="group border-line bg-surface/80 hover:border-magenta focus-visible:ring-accent/50 flex w-full cursor-pointer items-center gap-3.5 border-2 p-3 text-left transition-all hover:shadow-[6px_6px_0_0_rgba(255,43,214,0.18)] focus:outline-none focus-visible:ring-2"
                  >
                    <Cover
                      url={playlist.cover_url}
                      alt={playlist.name}
                      className="border-line group-hover:border-magenta h-16 w-16 border-2 transition-colors"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-ink group-hover:text-magenta font-display truncate text-sm font-bold tracking-[0.03em] uppercase transition-colors">
                        {playlist.name}
                      </p>
                      <p className="text-muted mt-0.5 truncate font-mono text-[12px]">
                        {playlist.description || "No description"}
                      </p>
                      <p className="text-muted mt-1.5 flex items-center gap-1.5 font-mono text-[12px]">
                        {playlist.is_public ? (
                          <Globe className="text-accent h-3 w-3" />
                        ) : (
                          <Lock className="text-magenta h-3 w-3" />
                        )}
                        <span>
                          {playlist.track_count} {playlist.track_count === 1 ? "track" : "tracks"}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{playlist.is_public ? "Public" : "Private"}</span>
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </main>
  );
}
