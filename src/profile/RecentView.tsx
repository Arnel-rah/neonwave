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
    <main className="h-full min-w-0 flex-1 space-y-5 overflow-y-auto px-7 py-6 font-sans">
      <header className="flex items-center gap-2">
        <h1 className="text-[22px] font-bold text-slate-100">Recent</h1>
        <span className="font-mono text-[11px] tracking-[0.2em] text-[#38bdf8]/80 uppercase">
          // HISTORY
        </span>
      </header>

      {authStatus === "loading" ? (
        <div aria-hidden="true" className="h-15 animate-pulse rounded-xl bg-[#1c192b]" />
      ) : username === null ? (
        <div className="space-y-3">
          <p className="text-sm text-slate-400">Sign in to see what you have been listening to.</p>
          <Button variant="primary" size="sm" onClick={onLogin}>
            Sign in with GitHub
          </Button>
        </div>
      ) : (
        <RecentList key={username} username={username} resolveCover={resolveCover} />
      )}
    </main>
  );
}
