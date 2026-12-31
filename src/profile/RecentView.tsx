import { useCallback, useMemo } from "react";

import type { AuthStatus } from "../auth/AuthContext";
import { Button } from "../components/ui/Button";
import { LoadingSignal } from "../components/ui/LoadingSignal";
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
    <main className="h-full min-h-0 min-w-0 flex-1 space-y-5 overflow-y-auto bg-transparent px-4 py-4 font-sans sm:px-7 sm:py-6">
      <header className="flex items-end gap-3">
        <div className="space-y-1">
          <p className="neon-magenta font-mono text-[13px] font-bold tracking-[0.28em] uppercase">
            Playback log
          </p>
          <div className="flex items-baseline gap-2">
            <h1 className="chromatic-text text-ink font-display text-3xl font-black tracking-tight uppercase">
              Recent
            </h1>
            <span className="text-muted font-mono text-[13px] font-bold tracking-[0.22em] uppercase">
              History
            </span>
          </div>
        </div>
      </header>

      {authStatus === "loading" ? (
        <LoadingSignal label="Loading recent listens" className="py-2" />
      ) : username === null ? (
        <div className="space-y-3 py-10 text-center">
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
