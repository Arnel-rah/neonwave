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
      className="group bg-subtle focus-visible:outline-accent relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full focus-visible:outline-2 focus-visible:outline-offset-2"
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
          className="text-magenta group-hover:text-accent font-sans text-lg font-semibold transition-colors"
        >
          {profile.username.slice(0, 1)}
        </span>
      )}
    </a>
  );
}

function PersonRow({
  profile,
  following,
  onChanged,
}: {
  profile: ProfileCard;
  following: boolean;
  onChanged: () => void;
}) {
  return (
    <li className="border-line-soft flex items-center gap-3 border-b py-3 last:border-b-0">
      <ProfileAvatar profile={profile} />
      <div className="min-w-0 flex-1">
        <a
          href={`/u/${profile.username}`}
          className="text-ink hover:text-magenta block truncate font-sans text-sm font-medium transition-colors"
        >
          {profile.display_name ?? profile.username}
        </a>
        <p className="text-muted mt-0.5 truncate font-sans text-xs">@{profile.username}</p>
      </div>
      <FollowButton username={profile.username} following={following} onChanged={onChanged} />
    </li>
  );
}

function PeopleSection({
  title,
  subtitle,
  profiles,
  following,
  onChanged,
  headingId,
}: {
  title: string;
  subtitle: string;
  profiles: ProfileCard[];
  following: boolean;
  onChanged: () => void;
  headingId: string;
}) {
  return (
    <section aria-labelledby={headingId} className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 id={headingId} className="text-ink font-sans text-xl font-semibold">
            {title}
          </h2>
          <p className="text-muted mt-1 font-sans text-sm">{subtitle}</p>
        </div>
        <span className="text-muted shrink-0 font-sans text-sm tabular-nums">
          {String(profiles.length).padStart(2, "0")}
        </span>
      </div>
      <ul className="space-y-3">
        {profiles.map((profile) => (
          <PersonRow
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
    <section aria-label="Loading people" className="space-y-4">
      <LoadingSignal label="Loading people" className="py-2" />
      <div className="space-y-3" aria-hidden="true">
        {[0, 1, 2].map((item) => (
          <div
            key={item}
            className="border-line-soft flex items-center gap-3 border-b py-3 last:border-b-0"
          >
            <div className="bg-subtle h-12 w-12 shrink-0 animate-pulse rounded-full" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="bg-subtle h-3 w-24 animate-pulse rounded-full" />
              <div className="bg-line-soft h-2.5 w-16 animate-pulse rounded-full" />
            </div>
            <div className="bg-subtle h-8 w-16 animate-pulse rounded-full" />
          </div>
        ))}
      </div>
    </section>
  );
}

function EmptyState() {
  return (
    <section className="py-10 text-center">
      <span className="text-magenta mx-auto flex h-12 w-12 items-center justify-center rounded-full">
        <Users className="h-6 w-6" aria-hidden="true" />
      </span>
      <h2 className="text-ink mt-3 font-sans text-lg font-semibold">No one here yet</h2>
      <p className="text-muted mx-auto mt-2 max-w-sm font-sans text-sm leading-relaxed">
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
      <div className="mx-auto max-w-6xl space-y-7">
        <header>
          <p className="text-magenta font-sans text-xs font-medium">Signal network</p>
          <h1 className="text-ink mt-1 font-sans text-3xl font-semibold sm:text-4xl">Friends</h1>
          <p className="text-muted mt-2 max-w-lg font-sans text-sm leading-relaxed">
            Follow people you trust and keep up with what they are listening to.
          </p>
        </header>

        {authStatus === "loading" ? (
          <PeopleSkeleton />
        ) : !signedIn ? (
          <section className="py-10 text-center">
            <Users className="text-magenta mx-auto h-6 w-6" aria-hidden="true" />
            <h2 className="text-ink mt-4 font-sans text-lg font-semibold">
              Your circle starts here
            </h2>
            <p className="text-muted mx-auto mt-2 max-w-sm font-sans text-sm leading-relaxed">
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
          <section role="alert" className="text-danger font-sans text-sm">
            Could not load friends. Please try again in a moment.
          </section>
        ) : hasFriends || suggestions.length > 0 ? (
          <div className="space-y-8">
            {hasFriends && (
              <PeopleSection
                title="Your friends"
                subtitle="People you follow on Neon Wave."
                profiles={friends}
                following
                onChanged={refreshFriends}
                headingId="friends-list-heading"
              />
            )}
            {suggestions.length > 0 && (
              <PeopleSection
                title="People you may know"
                subtitle="Public profiles you might want to follow."
                profiles={suggestions}
                following={false}
                onChanged={refreshFriends}
                headingId="friends-suggestions-heading"
              />
            )}
          </div>
        ) : (
          <EmptyState />
        )}
      </div>
    </main>
  );
}
