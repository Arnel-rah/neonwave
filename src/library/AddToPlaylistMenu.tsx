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
        <div className="absolute top-full right-0 z-30 mt-2 w-60 rounded-xl bg-[#1c192b] p-2 text-left shadow-[0_18px_40px_-12px_rgba(0,0,0,0.85)] ring-1 ring-white/10">
          <p className="px-2 pt-1 pb-1.5 font-mono text-[10px] tracking-[0.18em] text-[#38bdf8]/80 uppercase">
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
                    className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-sm text-slate-200 transition-colors hover:bg-[#26223b] disabled:opacity-50"
                  >
                    <span className="truncate">{playlist.name}</span>
                    <span className="shrink-0 font-mono text-[11px] text-slate-500 tabular-nums">
                      {busy === `playlist:${playlist.id}` ? "…" : playlist.track_count}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-2 pb-1.5 text-xs text-slate-400">No playlists yet.</p>
          )}

          <form onSubmit={handleCreate} className="mt-2 flex gap-1.5 border-t border-white/5 pt-2">
            <input
              ref={inputRef}
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={100}
              placeholder="New playlist…"
              aria-label="New playlist name"
              className="min-w-0 flex-1 rounded-lg bg-[#12101c] px-2 py-1.5 text-xs text-slate-100 outline-none placeholder:text-slate-500 focus:ring-1 focus:ring-[#38bdf8]/70"
            />
            <button
              type="submit"
              disabled={!name.trim() || busy !== null}
              className="cursor-pointer rounded-lg bg-[#38bdf8]/15 px-2.5 text-xs font-semibold text-[#38bdf8] transition-colors hover:bg-[#38bdf8]/25 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {busy === "create" ? "…" : "Create"}
            </button>
          </form>

          {failed && (
            <p role="alert" className="mt-1.5 px-2 text-[11px] text-rose-300">
              {failed}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
