export const MIN_TRACK_DURATION_S = 30;
export const MAX_THRESHOLD_S = 240;
export const MAX_JUMP_S = 2;

export function scrobbleThreshold(duration: number): number {
  if (duration <= MIN_TRACK_DURATION_S) return Number.POSITIVE_INFINITY;
  return Math.min(Math.floor(duration / 2), MAX_THRESHOLD_S);
}

export function listenedDelta(previous: number | null, current: number): number {
  if (previous === null) return 0;
  const delta = current - previous;
  return delta > 0 && delta <= MAX_JUMP_S ? delta : 0;
}
