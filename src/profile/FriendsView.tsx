import { useState } from "react";
import { Users } from "lucide-react";

import type { AuthStatus } from "../auth/AuthContext";
import { Button } from "../components/ui/Button";
import { LoadingSignal } from "../components/ui/LoadingSignal";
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
      className="border-magenta bg-subtle hover:border-accent focus-visible:outline-accent relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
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
    <li className="group">
      <div className="flex items-center gap-3.5 py-2">
        <ProfileAvatar profile={profile} />
        <div className="min-w-0 flex-1">
          <a
            href={`/u/${profile.username}`}
            className="text-ink hover:text-magenta font-display block truncate text-xs font-bold tracking-[0.04em] uppercase transition-colors"
          >
            {profile.display_name ?? profile.username}
          </a>
          <p className="text-muted mt-1 truncate font-mono text-[14px]">@{profile.username}</p>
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
            className="neon-cyan font-display text-base font-extrabold tracking-[0.12em] uppercase"
          >
            {title}
          </h2>
          <p className="text-muted mt-1 font-mono text-[14px]">{subtitle}</p>
        </div>
        <span className="text-magenta font-mono text-[13px] font-bold tabular-nums">
          {profiles.length}
        </span>
      </div>
      <ul className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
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
  return <LoadingSignal label="Loading people" className="py-4" />;
}

function EmptyState() {
  return (
    <section className="py-10 text-center">
      <Users className="text-magenta mx-auto h-6 w-6" aria-hidden="true" />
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
    <main className="h-full min-h-0 min-w-0 flex-1 overflow-y-auto bg-transparent px-4 py-4 font-sans sm:px-7 sm:py-6">
      <div className="mx-auto max-w-4xl space-y-7">
        <header>
          <p className="neon-magenta font-mono text-[13px] font-bold tracking-[0.28em] uppercase">
            Signal network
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
          <section className="py-10 text-center">
            <Users className="text-magenta mx-auto h-6 w-6" aria-hidden="true" />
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
          <p role="alert" className="text-danger font-mono text-[13px]">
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
