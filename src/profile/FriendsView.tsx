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
      className="border-magenta bg-subtle hover:border-accent focus-visible:outline-accent relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-none border-2 shadow-[5px_5px_0_0_rgba(255,43,214,0.22)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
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
          className="text-magenta group-hover:text-accent font-display text-lg font-bold uppercase transition-colors"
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
    <li className="group border-line bg-page/55 hover:border-magenta rounded-none border p-4 transition-colors hover:shadow-[0_0_18px_rgba(255,43,214,0.12)]">
      <div className="flex items-center gap-3.5">
        <ProfileAvatar profile={profile} />
        <div className="min-w-0 flex-1">
          <a
            href={`/u/${profile.username}`}
            className="text-ink hover:text-magenta font-display block truncate text-xs font-bold tracking-[0.04em] uppercase transition-colors"
          >
            {profile.display_name ?? profile.username}
          </a>
          <p className="text-muted mt-1 truncate font-mono text-[13px]">@{profile.username}</p>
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
      <div className="border-line flex items-end justify-between gap-4 border-b pb-2">
        <div>
          <h2
            id="friends-people-heading"
            className="neon-cyan font-display text-base font-extrabold tracking-[0.12em] uppercase"
          >
            {title}
          </h2>
          <p className="text-muted mt-1 font-mono text-[13px]">{subtitle}</p>
        </div>
        <span className="border-magenta bg-magenta-soft text-magenta rounded-none border px-2.5 py-0.5 font-mono text-[12px] font-bold tabular-nums">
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
          className="border-line bg-page/55 flex animate-pulse items-center gap-3.5 border p-4"
        >
          <div className="bg-subtle border-line h-14 w-14 shrink-0 border" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="bg-subtle h-3.5 w-1/2" />
            <div className="bg-line-soft h-3 w-1/3" />
          </div>
          <div className="bg-subtle border-line h-8 w-20 border" />
        </div>
      ))}
    </div>
  );
}

function EmptyState() {
  return (
    <section className="cyber-panel border-line rounded-none border border-dashed px-6 py-12 text-center">
      <span className="border-magenta bg-magenta-soft text-magenta mx-auto flex h-12 w-12 items-center justify-center rounded-none border-2">
        <Users className="h-5 w-5" aria-hidden="true" />
      </span>
      <h2 className="text-ink font-display mt-4 text-lg font-bold tracking-[0.08em] uppercase">
        No one here yet
      </h2>
      <p className="text-muted mx-auto mt-2 max-w-sm font-mono text-xs leading-relaxed">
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
    <main className="h-full min-w-0 flex-1 overflow-y-auto bg-transparent px-7 py-6 font-sans">
      <div className="mx-auto max-w-4xl space-y-7">
        <header className="border-line border-b pb-5">
          <p className="neon-magenta font-mono text-[12px] font-bold tracking-[0.28em] uppercase">
            // Signal network
          </p>
          <h1 className="chromatic-text text-ink font-display mt-1 text-3xl font-black tracking-tight uppercase">
            Friends
          </h1>
          <p className="text-muted mt-2 max-w-md font-mono text-xs leading-relaxed">
            Follow people you trust and keep up with what they are listening to.
          </p>
        </header>

        {authStatus === "loading" ? (
          <PeopleSkeleton />
        ) : !signedIn ? (
          <section className="cyber-panel border-line rounded-none border border-dashed px-6 py-12 text-center">
            <span className="border-magenta bg-magenta-soft text-magenta mx-auto flex h-12 w-12 items-center justify-center rounded-none border-2">
              <Users className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="text-ink font-display mt-4 text-lg font-bold tracking-[0.08em] uppercase">
              Your circle starts here
            </h2>
            <p className="text-muted mx-auto mt-2 max-w-sm font-mono text-xs leading-relaxed">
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
            className="border-danger bg-danger-soft text-danger rounded-none border px-4 py-3 font-mono text-xs"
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
