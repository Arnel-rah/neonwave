import { useCallback, useMemo } from "react";

import type { AuthStatus } from "../auth/AuthContext";
import { Button } from "../components/ui/Button";
import type { RecentItem } from "../types/profile";
import type { Track } from "../types/music";
import { RecentList } from "./RecentList";
import { buildLocalCoverIndex, findLocalCover } from "./recentCover";

interface RecentViewProps {
  username: string | null;
  authStatus: AuthStatus;
  onLogin: () => void;
  localTracks: Track[];
}

export function RecentView({ username, authStatus, onLogin, localTracks }: RecentViewProps) {
  const localCovers = useMemo(() => buildLocalCoverIndex(localTracks), [localTracks]);
  const resolveCover = useCallback(
    (item: RecentItem) => findLocalCover(localCovers, item),
    [localCovers],
  );

  return (
    <main className="h-full min-w-0 flex-1 space-y-5 overflow-y-auto bg-transparent px-7 py-6 font-sans">
      <header className="border-line flex items-end gap-3 border-b pb-3">
        <div className="space-y-1">
          <p className="neon-magenta font-mono text-[10px] font-bold tracking-[0.28em] uppercase">
            // Playback log
          </p>
          <div className="flex items-baseline gap-2">
            <h1 className="chromatic-text text-ink font-display text-2xl font-black tracking-tight uppercase">
              Recent
            </h1>
            <span className="text-muted font-mono text-[10px] font-bold tracking-[0.22em] uppercase">
              History
            </span>
          </div>
        </div>
      </header>

      {authStatus === "loading" ? (
        <div aria-hidden="true" className="bg-subtle border-line h-15 animate-pulse border" />
      ) : username === null ? (
        <div className="cyber-panel border-line space-y-3 border border-dashed px-6 py-10 text-center">
          <p className="text-muted font-mono text-xs">
            Sign in to see what you have been listening to.
          </p>
          <Button variant="primary" size="sm" onClick={onLogin}>
            Sign in
          </Button>
        </div>
      ) : (
        <RecentList key={username} username={username} resolveCover={resolveCover} />
      )}
    </main>
  );
}
