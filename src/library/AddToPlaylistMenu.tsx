import { useEffect, useRef, useState, type FormEvent } from "react";
import { ListPlus } from "lucide-react";

import type { PlaylistSummary } from "../types/library";
import { IconButton } from "../components/ui/IconButton";

interface AddToPlaylistMenuProps {
  playlists: PlaylistSummary[];
  disabled?: boolean;
  onAdd: (playlistId: number) => Promise<boolean>;
  onCreate: (name: string) => Promise<boolean>;
}

export function AddToPlaylistMenu({
  playlists,
  disabled = false,
  onAdd,
  onCreate,
}: AddToPlaylistMenuProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: globalThis.MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    inputRef.current?.focus();

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  async function handleAdd(playlistId: number) {
    if (busy !== null) return;
    setBusy(`playlist:${playlistId}`);
    setFailed(null);
    const ok = await onAdd(playlistId);
    setBusy(null);
    if (ok) {
      setOpen(false);
    } else {
      setFailed("Could not add to playlist.");
    }
  }

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || busy !== null) return;
    setBusy("create");
    setFailed(null);
    const ok = await onCreate(trimmed);
    setBusy(null);
    if (ok) {
      setName("");
      setOpen(false);
    } else {
      setFailed("Could not create playlist.");
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <IconButton
        aria-label="Add to playlist"
        title={disabled ? "Sign in to use playlists" : "Add to playlist"}
        disabled={disabled}
        className="p-2 disabled:cursor-not-allowed disabled:opacity-40"
        onClick={() => {
          setOpen((previous) => !previous);
          setFailed(null);
        }}
      >
        <ListPlus className="h-4 w-4" />
      </IconButton>

      {open && (
        <div className="border-line bg-surface absolute top-full right-0 z-30 mt-2 w-60 rounded-none border-2 p-2 text-left shadow-[6px_6px_0_0_rgba(255,43,214,0.25)]">
          <p className="text-magenta border-line border-b px-2 pt-1 pb-2 font-mono text-[13px] font-bold tracking-[0.2em] uppercase">
            Add to playlist
          </p>

          {playlists.length > 0 ? (
            <ul className="max-h-44 space-y-0.5 overflow-y-auto">
              {playlists.map((playlist) => (
                <li key={playlist.id}>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => void handleAdd(playlist.id)}
                    className="text-ink hover:bg-subtle hover:text-accent flex w-full cursor-pointer items-center justify-between gap-2 rounded-none px-2 py-1.5 text-left font-mono text-[14px] transition-colors disabled:opacity-50"
                  >
                    <span className="truncate">{playlist.name}</span>
                    <span className="text-muted shrink-0 text-[14px] tabular-nums">
                      {busy === `playlist:${playlist.id}` ? "…" : playlist.track_count}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted px-2 pb-1.5 font-mono text-[13px]">No playlists yet.</p>
          )}

          <form onSubmit={handleCreate} className="border-line mt-2 flex gap-1.5 border-t pt-2">
            <input
              ref={inputRef}
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={100}
              placeholder="New playlist…"
              aria-label="New playlist name"
              className="border-line bg-page text-ink placeholder:text-faint focus:border-accent focus:bg-surface min-w-0 flex-1 rounded-none border px-2 py-1.5 font-mono text-[14px] outline-none"
            />
            <button
              type="submit"
              disabled={!name.trim() || busy !== null}
              className="border-accent bg-accent-soft text-accent hover:bg-subtle cursor-pointer rounded-none border px-2.5 font-mono text-[13px] font-bold tracking-[0.1em] uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-40"
            >
              {busy === "create" ? "…" : "Create"}
            </button>
          </form>

          {failed && (
            <p role="alert" className="text-danger mt-1.5 px-2 text-[14px]">
              {failed}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
