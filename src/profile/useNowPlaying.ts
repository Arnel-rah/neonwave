import { useEffect, useState } from "react";

import { apiUrl } from "../lib/api";
import type { NowPlaying } from "../types/profile";
import { useApi } from "./useApi";

const FIRST_EVENT_TIMEOUT_MS = 8_000;
const POLL_INTERVAL_MS = 15_000;

interface Streamed {
  username: string;
  value: NowPlaying | null;
}

export function useNowPlaying(username: string): NowPlaying | null {
  const [streamed, setStreamed] = useState<Streamed | null>(null);
  const [brokenFor, setBrokenFor] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const source = new EventSource(apiUrl(`/users/${username}/nowplaying/stream`), {
      withCredentials: true,
    });
    let received = false;

    const watchdog = window.setTimeout(() => {
      if (!received) setBrokenFor(username);
    }, FIRST_EVENT_TIMEOUT_MS);

    source.addEventListener("nowplaying", (event: MessageEvent<string>) => {
      received = true;
      window.clearTimeout(watchdog);
      try {
        setStreamed({ username, value: JSON.parse(event.data) as NowPlaying | null });
        setBrokenFor(null);
      } catch {
        throw new Error("Not Implemented yet");
      }
    });

    source.onerror = () => {
      if (source.readyState === EventSource.CLOSED) {
        window.clearTimeout(watchdog);
        setBrokenFor(username);
      }
    };

    return () => {
      window.clearTimeout(watchdog);
      source.close();
    };
  }, [username]);

  const polling = brokenFor === username;

  useEffect(() => {
    if (!polling) return;
    const id = window.setInterval(() => setTick((value) => value + 1), POLL_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [polling]);

  const polled = useApi<NowPlaying>(polling ? `/users/${username}/nowplaying` : null, tick);

  if (polling) return polled.data;
  return streamed !== null && streamed.username === username ? streamed.value : null;
}
