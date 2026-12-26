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
    <main className="bg-page h-full min-w-0 flex-1 space-y-5 overflow-y-auto px-7 py-6 font-sans">
      <header className="flex items-center gap-2">
        <h1 className="text-ink text-[22px] font-bold">Recent</h1>
        <span className="text-muted text-[11px] font-medium tracking-[0.2em] uppercase">
          History
        </span>
      </header>

      {authStatus === "loading" ? (
        <div aria-hidden="true" className="bg-subtle h-15 animate-pulse rounded-xl" />
      ) : username === null ? (
        <div className="space-y-3">
          <p className="text-muted text-sm">Sign in to see what you have been listening to.</p>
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
