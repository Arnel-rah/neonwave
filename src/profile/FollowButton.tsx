import { useState } from "react";

import { Button } from "../components/ui/Button";
import { api } from "../lib/api";

interface FollowButtonProps {
  username: string;
  following: boolean;
  onChanged: () => void;
}

export function FollowButton({ username, following, onChanged }: FollowButtonProps) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function toggle() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      await api<void>(`/follows/${username}`, { method: following ? "DELETE" : "PUT" });
      onChanged();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        variant={following ? "surface" : "primary"}
        size="sm"
        aria-pressed={following}
        disabled={busy}
        onClick={() => void toggle()}
      >
        {following ? "Following" : "Follow"}
      </Button>
      {failed && (
        <p role="alert" className="text-xs text-red-400">
          Could not update. Try again.
        </p>
      )}
    </div>
  );
}
