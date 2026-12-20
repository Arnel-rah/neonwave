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
    <main className="h-full min-w-0 flex-1 space-y-5 overflow-y-auto px-7 py-6 font-sans">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-slate-400 transition-colors hover:text-[#38bdf8]"
      >
        <ArrowLeft className="h-4 w-4" />
        All playlists
      </button>

      {loading && !data && (
        <div aria-hidden="true" className="h-44 animate-pulse rounded-2xl bg-[#1c192b]" />
      )}

      {error && !data && (
        <p
          role="alert"
          className="rounded-xl bg-rose-500/10 px-4 py-3 text-sm text-rose-300 shadow-[inset_2px_0_0_#fb7185]"
        >
          {describePlaylistError(error)}
        </p>
      )}

      {data && (
        <>
          <header className="relative overflow-hidden rounded-2xl bg-[#1c192b]/85 p-5 shadow-[0_20px_44px_-16px_rgba(7,6,14,0.92),inset_0_1px_rgba(255,255,255,0.06)]">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-[#38bdf8]/65 via-[#e879f9]/65 to-transparent"
            />
            <div className="flex items-center gap-5">
              <Cover url={data.cover_url} alt={data.name} className="h-24 w-24 rounded-2xl" />
              <div className="min-w-0 flex-1 space-y-1.5">
                {editingName ? (
                  <form onSubmit={handleRename} className="flex flex-wrap items-center gap-2">
                    <input
                      autoFocus
                      value={nameDraft}
                      onChange={(event) => setNameDraft(event.target.value)}
                      maxLength={100}
                      aria-label="Playlist name"
                      className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#12101c] px-2.5 py-1.5 text-lg font-bold text-slate-100 outline-none focus:border-[#38bdf8]/70"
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
                    <h1 className="truncate text-2xl font-bold tracking-tight text-slate-100">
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
                <p className="text-sm leading-relaxed text-slate-400">
                  {data.description || "No description"}
                </p>
                <p className="flex items-center gap-1.5 font-mono text-[11px] text-slate-500">
                  {data.is_public ? (
                    <Globe className="h-3 w-3 text-[#38bdf8]/80" />
                  ) : (
                    <Lock className="h-3 w-3 text-[#e879f9]/80" />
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
                  className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-rose-500/15 px-3.5 text-xs font-semibold text-rose-300 transition-colors hover:bg-rose-500/25 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Confirm delete
                </button>
              </span>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                className="ml-auto hover:text-rose-300"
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
              className="rounded-xl bg-[#38bdf8]/10 px-4 py-2.5 text-xs text-[#7dd3fc] shadow-[inset_2px_0_0_#38bdf8]"
            >
              {feedback}
            </p>
          )}
          {actionError && (
            <p
              role="alert"
              className="rounded-xl bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300 shadow-[inset_2px_0_0_#fb7185]"
            >
              {actionError}
            </p>
          )}

          {data.tracks.length === 0 ? (
            <div className="rounded-2xl bg-[#1c192b]/60 px-5 py-10 text-center">
              <p className="text-sm font-medium text-slate-200">This playlist is empty</p>
              <p className="mt-1 text-xs text-slate-400">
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
                    className={`group flex items-center gap-2 rounded-xl px-2 py-2 transition-colors ${
                      isCurrent
                        ? "bg-[#1c192b]/90 shadow-[inset_2px_0_0_#38bdf8]"
                        : "hover:bg-[#1c192b]/60"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onPlayQueue(detailTracks, index)}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]/60"
                    >
                      <span className="w-6 shrink-0 text-center font-mono text-xs text-slate-500 tabular-nums">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <Cover url={item.cover_url} alt={item.title} className="h-10 w-10" />
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block truncate text-sm font-semibold ${
                            isCurrent ? "text-[#38bdf8]" : "text-slate-100"
                          }`}
                        >
                          {item.title}
                        </span>
                        <span className="block truncate text-xs text-slate-400">
                          {item.artist}
                          {item.album ? ` · ${item.album}` : ""}
                        </span>
                      </span>
                      <span className="shrink-0 font-mono text-xs text-slate-500 tabular-nums">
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
                        className="p-1.5 hover:text-rose-300 disabled:cursor-not-allowed disabled:opacity-30"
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
    <main className="h-full min-w-0 flex-1 space-y-6 overflow-y-auto px-7 py-6 font-sans">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h1 className="text-[22px] font-bold text-slate-100">Playlists</h1>
          <span className="font-mono text-[11px] tracking-[0.2em] text-[#38bdf8]/80 uppercase">
            // YOUR COLLECTION
          </span>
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
        <div aria-hidden="true" className="h-24 animate-pulse rounded-2xl bg-[#1c192b]" />
      ) : !signedIn ? (
        <div className="space-y-3">
          <p className="text-sm text-slate-400">
            Sign in to create playlists and sync them with your account.
          </p>
          <Button variant="primary" size="sm" onClick={onLogin}>
            Sign in with GitHub
          </Button>
        </div>
      ) : (
        <>
          {creating && (
            <form
              onSubmit={handleCreate}
              className="space-y-3 rounded-2xl bg-[#1c192b]/80 p-4 shadow-[inset_0_1px_rgba(255,255,255,0.04)]"
            >
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
                <input
                  autoFocus
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={100}
                  placeholder="Playlist name"
                  aria-label="Playlist name"
                  className="rounded-lg border border-white/10 bg-[#12101c] px-3 py-2 text-sm text-slate-100 outline-none placeholder:text-slate-600 focus:border-[#38bdf8]/70"
                />
                <input
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  maxLength={500}
                  placeholder="Description (optional)"
                  aria-label="Playlist description"
                  className="rounded-lg border border-white/10 bg-[#12101c] px-3 py-2 text-sm text-slate-100 outline-none placeholder:text-slate-600 focus:border-[#38bdf8]/70"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={isPublic}
                    onChange={(event) => setIsPublic(event.target.checked)}
                    className="accent-[#38bdf8]"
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
                <p role="alert" className="text-xs text-rose-300">
                  {formError}
                </p>
              )}
            </form>
          )}

          {playlists.error && (
            <p
              role="alert"
              className="rounded-xl bg-rose-500/10 px-4 py-3 text-sm text-rose-300 shadow-[inset_2px_0_0_#fb7185]"
            >
              {playlists.error}
            </p>
          )}

          {playlists.loading && playlists.items.length === 0 ? (
            <div aria-hidden="true" className="grid gap-3 sm:grid-cols-2">
              {[0, 1, 2, 3].map((index) => (
                <div key={index} className="h-22 animate-pulse rounded-2xl bg-[#1c192b]" />
              ))}
            </div>
          ) : playlists.items.length === 0 ? (
            <div className="rounded-2xl bg-[#1c192b]/65 px-5 py-10 text-center shadow-[inset_0_1px_rgba(255,255,255,0.04)]">
              <p className="text-sm font-medium text-slate-200">No playlists yet</p>
              <p className="mt-1 text-xs text-slate-400">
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
                    className="group flex w-full cursor-pointer items-center gap-3.5 rounded-2xl bg-[#1c192b]/75 p-3 text-left shadow-[inset_0_1px_rgba(255,255,255,0.04),0_10px_24px_-16px_rgba(7,6,14,0.9)] transition-all hover:bg-[#221e35] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]/70"
                  >
                    <Cover
                      url={playlist.cover_url}
                      alt={playlist.name}
                      className="h-16 w-16 rounded-xl"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-semibold text-slate-100 transition-colors group-hover:text-white">
                        {playlist.name}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-400">
                        {playlist.description || "No description"}
                      </p>
                      <p className="mt-1.5 flex items-center gap-1.5 font-mono text-[11px] text-slate-500">
                        {playlist.is_public ? (
                          <Globe className="h-3 w-3 text-[#38bdf8]/80" />
                        ) : (
                          <Lock className="h-3 w-3 text-[#e879f9]/80" />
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
