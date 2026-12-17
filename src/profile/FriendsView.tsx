import { useState, type FormEvent } from "react";

import type { AuthStatus } from "../auth/AuthContext";
import { Button } from "../components/ui/Button";
import { FeedList } from "./FeedList";
import { parseUsername } from "./format";

interface FriendsViewProps {
  authStatus: AuthStatus;
  signedIn: boolean;
  onLogin: () => void;
}

function UserLookup() {
  const [value, setValue] = useState("");
  const [invalid, setInvalid] = useState(false);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const name = parseUsername(value);
    if (name === null) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    window.open(`/u/${name}`, "_blank", "noopener,noreferrer");
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <label htmlFor="lookup" className="text-sm font-medium text-slate-200">
        Find someone by username
      </label>
      <div className="flex gap-2">
        <input
          id="lookup"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="@username"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={invalid}
          className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#12101c] px-3 py-2 font-mono text-sm text-slate-100 outline-none placeholder:text-slate-600 focus:border-[#38bdf8]/70"
        />
        <Button type="submit" variant="surface" size="sm">
          Open
        </Button>
      </div>
      {invalid && <p className="text-xs text-amber-300">Enter a valid username.</p>}
    </form>
  );
}

export function FriendsView({ authStatus, signedIn, onLogin }: FriendsViewProps) {
  return (
    <main className="h-full min-w-0 flex-1 space-y-6 overflow-y-auto px-7 py-6 font-sans">
      <header className="flex items-center gap-2">
        <h1 className="text-[22px] font-bold text-slate-100">Friends</h1>
        <span className="font-mono text-[11px] tracking-[0.2em] text-[#38bdf8]/80 uppercase">
          // ACTIVITY
        </span>
      </header>

      {authStatus === "loading" ? (
        <div aria-hidden="true" className="h-15 animate-pulse rounded-xl bg-[#1c192b]" />
      ) : !signedIn ? (
        <div className="space-y-3">
          <p className="text-sm text-slate-400">
            Sign in to follow people and see what they listen to.
          </p>
          <Button variant="primary" size="sm" onClick={onLogin}>
            Sign in with GitHub
          </Button>
        </div>
      ) : (
        <>
          <UserLookup />
          <FeedList />
        </>
      )}
    </main>
  );
}
