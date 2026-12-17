import { ApiError } from "../lib/api";

const dateTime = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });
const USERNAME_RE = /^[a-z0-9_-]{3,30}$/;

export function formatDateTime(iso: string): string {
  return dateTime.format(new Date(iso));
}

export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

export function describeError(error: Error): string {
  if (error instanceof ApiError) {
    if (error.status === 403) return "This profile is private.";
    if (error.status === 404) return "User not found.";
  }
  return "Could not load this data. Please try again in a moment.";
}

export function parseUsername(raw: string): string | null {
  const name = raw.trim().replace(/^@/, "").toLowerCase();
  return USERNAME_RE.test(name) ? name : null;
}
