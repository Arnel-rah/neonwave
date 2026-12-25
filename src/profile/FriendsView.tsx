import { useState } from "react";
import { Users } from "lucide-react";

import type { AuthStatus } from "../auth/AuthContext";
import { Button } from "../components/ui/Button";
import type { FriendsData, ProfileCard } from "../types/profile";
import { FollowButton } from "./FollowButton";
import { useApi } from "./useApi";

interface FriendsViewProps {
  authStatus: AuthStatus;
  signedIn: boolean;
  onLogin: () => void;
}

function ProfileAvatar({ profile }: { profile: ProfileCard }) {
  const label = profile.display_name
    ? `${profile.display_name} (@${profile.username})`
    : `@${profile.username}`;

  return (
    <a
      href={`/u/${profile.username}`}
      title={label}
      aria-label={`Profile: @${profile.username}`}
      className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#26223b] shadow-[0_8px_20px_-10px_rgba(7,6,14,0.9),inset_0_1px_rgba(255,255,255,0.06)] ring-2 ring-white/10 transition-all duration-150 hover:ring-[#38bdf8]/80 focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[#38bdf8]"
    >
      {profile.avatar_url ? (
        <img
          src={profile.avatar_url}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover"
        />
      ) : (
        <span
          aria-hidden="true"
          className="font-mono text-lg font-bold text-[#e879f9] uppercase transition-colors group-hover:text-[#38bdf8]"
        >
          {profile.username.slice(0, 1)}
        </span>
      )}
    </a>
  );
}

function PersonCard({
  profile,
  following,
  onChanged,
}: {
  profile: ProfileCard;
  following: boolean;
  onChanged: () => void;
}) {
  return (
    <li className="group relative overflow-hidden rounded-2xl bg-[#1c192b]/80 p-4 shadow-[0_14px_30px_-22px_rgba(7,6,14,0.95),inset_0_1px_rgba(255,255,255,0.04)] ring-1 ring-white/[0.06] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#201c33]/90 hover:ring-[#38bdf8]/25">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-[#38bdf8]/30 to-transparent opacity-0 transition-opacity group-hover:opacity-100"
      />
      <div className="flex items-center gap-3.5">
        <ProfileAvatar profile={profile} />
        <div className="min-w-0 flex-1">
          <a
            href={`/u/${profile.username}`}
            className="block truncate text-sm font-semibold text-slate-100 transition-colors hover:text-[#38bdf8]"
          >
            {profile.display_name ?? profile.username}
          </a>
          <p className="mt-0.5 truncate font-mono text-xs text-slate-400">@{profile.username}</p>
        </div>
        <FollowButton username={profile.username} following={following} onChanged={onChanged} />
      </div>
    </li>
  );
}

function PeopleSection({
  title,
  subtitle,
  profiles,
  following,
  onChanged,
}: {
  title: string;
  subtitle: string;
  profiles: ProfileCard[];
  following: boolean;
  onChanged: () => void;
}) {
  return (
    <section aria-labelledby="friends-people-heading" className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2
            id="friends-people-heading"
            className="text-lg font-bold tracking-tight text-slate-100"
          >
            {title}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
        </div>
        <span className="rounded-full bg-[#1c192b] px-3 py-1 font-mono text-[11px] font-semibold text-[#38bdf8] tabular-nums ring-1 ring-white/[0.06]">
          {profiles.length}
        </span>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {profiles.map((profile) => (
          <PersonCard
            key={profile.username}
            profile={profile}
            following={following}
            onChanged={onChanged}
          />
        ))}
      </ul>
    </section>
  );
}

function PeopleSkeleton() {
  return (
    <div aria-hidden="true" className="grid gap-3 sm:grid-cols-2">
      {[0, 1, 2, 3].map((index) => (
        <div
          key={index}
          className="flex animate-pulse items-center gap-3.5 rounded-2xl bg-[#1c192b]/70 p-4 ring-1 ring-white/[0.05]"
        >
          <div className="h-14 w-14 shrink-0 rounded-full bg-[#26223b]" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-3.5 w-1/2 rounded bg-white/[0.08]" />
            <div className="h-3 w-1/3 rounded bg-white/[0.05]" />
          </div>
          <div className="h-8 w-20 rounded-lg bg-[#26223b]" />
        </div>
      ))}
    </div>
  );
}

function EmptyState() {
  return (
    <section className="rounded-3xl border border-dashed border-white/10 bg-[#1c192b]/45 px-6 py-12 text-center shadow-[inset_0_1px_rgba(255,255,255,0.04)]">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#26223b]/80 text-[#38bdf8] ring-1 ring-white/[0.08]">
        <Users className="h-5 w-5" aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-lg font-semibold text-slate-100">No one here yet</h2>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-slate-400">
        When you follow someone, they will appear in your circle. Public profiles will show up here
        as suggestions.
      </p>
    </section>
  );
}

export function FriendsView({ authStatus, signedIn, onLogin }: FriendsViewProps) {
  const [refreshToken, setRefreshToken] = useState(0);
  const friendsApi = useApi<FriendsData>(signedIn ? "/friends" : null, refreshToken);
  const friends = friendsApi.data?.friends ?? [];
  const suggestions = friendsApi.data?.suggestions ?? [];
  const hasFriends = friends.length > 0;

  function refreshFriends() {
    setRefreshToken((value) => value + 1);
  }

  return (
    <main className="h-full min-w-0 flex-1 overflow-y-auto px-7 py-6 font-sans">
      <div className="mx-auto max-w-4xl space-y-7">
        <header className="relative overflow-hidden rounded-3xl bg-[#1c192b]/75 px-6 py-7 shadow-[inset_0_1px_rgba(255,255,255,0.05),0_20px_44px_-24px_rgba(7,6,14,0.95)] ring-1 ring-white/[0.07]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 right-[-5rem] h-56 w-56 rounded-full bg-[#e879f9]/10 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 left-1/4 h-44 w-44 rounded-full bg-[#38bdf8]/10 blur-3xl"
          />
          <div className="relative flex items-start justify-between gap-4">
            <div>
              <p className="font-mono text-[10px] font-medium tracking-[0.22em] text-[#38bdf8]/85 uppercase">
                // Social
              </p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-100">Friends</h1>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-400">
                Follow people you trust and keep up with what they are listening to.
              </p>
            </div>
            <span
              aria-hidden="true"
              className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#26223b]/80 text-[#38bdf8] shadow-[inset_0_1px_rgba(255,255,255,0.06)] ring-1 ring-white/[0.08] sm:inline-flex"
            >
              <Users className="h-5 w-5" />
            </span>
          </div>
        </header>

        {authStatus === "loading" ? (
          <PeopleSkeleton />
        ) : !signedIn ? (
          <section className="rounded-3xl border border-dashed border-white/10 bg-[#1c192b]/45 px-6 py-12 text-center shadow-[inset_0_1px_rgba(255,255,255,0.04)]">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#26223b]/80 text-[#e879f9] ring-1 ring-white/[0.08]">
              <Users className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-lg font-semibold text-slate-100">Your circle starts here</h2>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-slate-400">
              Sign in to follow people and see them in your friends list.
            </p>
            <div className="mt-5">
              <Button variant="primary" size="sm" onClick={onLogin}>
                Sign in
              </Button>
            </div>
          </section>
        ) : friendsApi.loading ? (
          <PeopleSkeleton />
        ) : friendsApi.error ? (
          <p
            role="alert"
            className="rounded-2xl bg-[#1c192b]/80 px-4 py-3 text-sm text-rose-300 shadow-[inset_2px_0_0_#fb7185,inset_0_1px_rgba(255,255,255,0.04)]"
          >
            Could not load friends. Please try again in a moment.
          </p>
        ) : hasFriends || suggestions.length > 0 ? (
          <PeopleSection
            title={hasFriends ? "Your friends" : "People you may know"}
            subtitle={
              hasFriends
                ? "People you follow on Neon Wave."
                : "Public profiles you might want to follow."
            }
            profiles={hasFriends ? friends : suggestions}
            following={hasFriends}
            onChanged={refreshFriends}
          />
        ) : (
          <EmptyState />
        )}
      </div>
    </main>
  );
}
