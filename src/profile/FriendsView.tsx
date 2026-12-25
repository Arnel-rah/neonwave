import { useState, type FormEvent } from "react";

import type { AuthStatus } from "../auth/AuthContext";
import { Button } from "../components/ui/Button";
import type { FriendsData, ProfileCard } from "../types/profile";
import { FeedList } from "./FeedList";
import { parseUsername } from "./format";
import { useApi } from "./useApi";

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
    window.location.assign(`/u/${name}`);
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

function ProfileCircles({ profiles }: { profiles: ProfileCard[] }) {
  return (
    <ul className="flex flex-wrap gap-4">
      {profiles.map((profile) => {
        const label = profile.display_name
          ? `${profile.display_name} (@${profile.username})`
          : `@${profile.username}`;
        return (
          <li key={profile.username}>
            <a
              href={`/u/${profile.username}`}
              title={label}
              aria-label={`Profile: @${profile.username}`}
              className="group relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-[#26223b] shadow-[0_8px_20px_-10px_rgba(7,6,14,0.9),inset_0_1px_rgba(255,255,255,0.06)] ring-2 ring-white/10 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_0_20px_rgba(56,189,248,0.28)] hover:ring-[#38bdf8]/80 focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[#38bdf8]"
            >
              {profile.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt=""
                  loading="lazy"
                  className="h-full w-full rounded-full object-cover"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="font-mono text-xl font-bold text-[#e879f9] uppercase transition-colors group-hover:text-[#38bdf8]"
                >
                  {profile.username.slice(0, 1)}
                </span>
              )}
            </a>
          </li>
        );
      })}
    </ul>
  );
}

export function FriendsView({ authStatus, signedIn, onLogin }: FriendsViewProps) {
  const friendsApi = useApi<FriendsData>(signedIn ? "/friends" : null);
  const friends = friendsApi.data?.friends ?? [];
  const suggestions = friendsApi.data?.suggestions ?? [];
  const hasFriends = friends.length > 0;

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
            Sign in
          </Button>
        </div>
      ) : (
        <>
          {friendsApi.loading ? (
            <div aria-hidden="true" className="flex gap-4">
              {[0, 1, 2, 3].map((index) => (
                <div key={index} className="h-16 w-16 animate-pulse rounded-full bg-[#26223b]" />
              ))}
            </div>
          ) : friendsApi.error ? (
            <p
              role="alert"
              className="rounded-2xl bg-[#1c192b]/80 px-4 py-3 text-xs text-rose-300 shadow-[inset_2px_0_0_#fb7185,inset_0_1px_rgba(255,255,255,0.04)]"
            >
              Could not load friends. Please try again in a moment.
            </p>
          ) : hasFriends || suggestions.length > 0 ? (
            <section
              aria-labelledby="friends-people-heading"
              className="space-y-4 rounded-2xl bg-[#1c192b]/55 p-5 shadow-[inset_0_1px_rgba(255,255,255,0.04),0_12px_28px_-18px_rgba(7,6,14,0.9)]"
            >
              <h2
                id="friends-people-heading"
                className="text-sm font-semibold tracking-tight text-slate-100"
              >
                {hasFriends ? "Your friends" : "Suggested profiles"}
              </h2>
              <ProfileCircles profiles={hasFriends ? friends : suggestions} />
            </section>
          ) : (
            <div className="rounded-2xl bg-[#1c192b]/65 px-5 py-8 text-center shadow-[inset_0_1px_rgba(255,255,255,0.04)]">
              <p className="text-sm font-medium text-slate-200">No one here yet</p>
              <p className="mt-1 text-xs text-slate-400">
                Follow someone to see their activity, or search for a username below.
              </p>
            </div>
          )}

          {hasFriends && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold tracking-tight text-slate-100">
                Recent activity
              </h2>
              <FeedList />
            </section>
          )}

          <UserLookup />
        </>
      )}
    </main>
  );
}
