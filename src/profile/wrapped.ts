import type { Wrapped } from "../types/profile";
import { formatActivityDate } from "./activity";
import { formatMinutes } from "./format";

function listensLabel(count: number): string {
  return `${count} ${count === 1 ? "listen" : "listens"}`;
}

export function formatWrappedHour(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00 UTC`;
}

export function formatWrappedSummary(data: Wrapped, username: string, profileUrl?: string): string {
  const lines = [
    `My ${data.year} on Auralus (@${username})`,
    `${listensLabel(data.scrobbles)} · ${formatMinutes(data.minutes)} listened`,
  ];

  const topArtist = data.top_artists[0];
  if (topArtist) {
    lines.push(
      `Top artist: ${topArtist.artist} (${topArtist.plays} ${topArtist.plays === 1 ? "play" : "plays"})`,
    );
  }

  const topTrack = data.top_tracks[0];
  if (topTrack) {
    lines.push(
      `Top track: ${topTrack.title} — ${topTrack.artist} (${topTrack.plays} ${topTrack.plays === 1 ? "play" : "plays"})`,
    );
  }

  const topAlbum = data.top_albums[0];
  if (topAlbum) {
    lines.push(
      `Top album: ${topAlbum.album} — ${topAlbum.artist} (${topAlbum.plays} ${topAlbum.plays === 1 ? "play" : "plays"})`,
    );
  }

  if (data.busiest_day) {
    lines.push(
      `Busiest day: ${formatActivityDate(data.busiest_day.date)} (${listensLabel(data.busiest_day.scrobbles)})`,
    );
  }

  if (data.top_hour) {
    lines.push(`Peak hour: ${formatWrappedHour(data.top_hour.hour)}`);
  }

  if (profileUrl) {
    lines.push(profileUrl);
  }

  return lines.join("\n");
}
