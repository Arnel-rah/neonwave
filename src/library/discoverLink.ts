export function readSharedPlaylistId(search: string): number | null {
  const raw = new URLSearchParams(search).get("playlist");
  if (!raw) return null;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function syncSharedPlaylistParam(playlistId: number | null): void {
  try {
    const url = new URL(window.location.href);
    if (playlistId === null) {
      url.searchParams.delete("playlist");
    } else {
      url.searchParams.set("playlist", String(playlistId));
    }
    window.history.replaceState(null, "", url);
  } catch {
    // Ignore history updates in restricted environments
  }
}
