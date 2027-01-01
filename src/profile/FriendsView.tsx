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
      className="group border-line-soft bg-subtle hover:border-accent focus-visible:outline-accent relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      {profile.avatar_url ? (
        <img
          src={profile.avatar_url}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        <span
          aria-hidden="true"
          className="text-magenta group-hover:text-accent font-display text-xl font-black uppercase transition-colors"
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
    <li>
      <article className="border-line-soft bg-surface/70 hover:border-accent/35 cyber-cut hover:bg-subtle/35 flex h-full items-center gap-3.5 border p-3.5 transition-all duration-200">
        <ProfileAvatar profile={profile} />
        <div className="min-w-0 flex-1">
          <a
            href={`/u/${profile.username}`}
            className="text-ink hover:text-accent font-display block truncate text-sm font-bold tracking-[0.04em] uppercase transition-colors"
          >
            {profile.display_name ?? profile.username}
          </a>
          <p className="text-muted mt-1 truncate font-mono text-[13px]">@{profile.username}</p>
        </div>
        <FollowButton username={profile.username} following={following} onChanged={onChanged} />
      </article>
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
          <h2 id={headingId} className="text-ink font-display text-xl font-bold tracking-[0.04em]">
            {title}
          </h2>
          <p className="text-muted mt-1 font-mono text-[13px]">{subtitle}</p>
        </div>
        <span className="border-line-soft bg-surface text-magenta shrink-0 rounded-full border px-3 py-1 font-mono text-[12px] font-bold tabular-nums">
          {String(profiles.length).padStart(2, "0")}
        </span>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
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
    <section aria-label="Loading people" className="space-y-4">
      <LoadingSignal label="Loading people" className="py-2" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
        {[0, 1, 2].map((item) => (
          <div
            key={item}
            className="border-line-soft bg-surface/70 cyber-cut flex items-center gap-3.5 border p-3.5"
          >
            <div className="bg-subtle h-16 w-16 shrink-0 animate-pulse rounded-2xl" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="bg-subtle h-3 w-24 animate-pulse rounded" />
              <div className="bg-line-soft h-2.5 w-16 animate-pulse rounded" />
            </div>
            <div className="bg-subtle h-9 w-20 animate-pulse rounded-lg" />
          </div>
        ))}
      </div>
    </section>
  );
}

function EmptyState() {
  return (
    <section className="border-line-soft bg-surface/50 cyber-cut px-5 py-12 text-center">
      <span className="border-magenta bg-magenta-soft text-magenta mx-auto flex h-14 w-14 items-center justify-center rounded-full border">
        <Users className="h-6 w-6" aria-hidden="true" />
      </span>
      <h2 className="text-ink font-display mt-4 text-lg font-bold tracking-[0.06em] uppercase">
        No one here yet
      </h2>
      <p className="text-muted mx-auto mt-2 max-w-sm font-mono text-[13px] leading-relaxed">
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
          <p className="neon-magenta font-mono text-[12px] font-bold tracking-[0.28em] uppercase">
            Signal network
          </p>
          <h1 className="chromatic-text text-ink font-display mt-1 text-3xl font-black tracking-tight sm:text-4xl">
            Friends
          </h1>
          <p className="text-muted mt-2 max-w-lg font-mono text-[13px] leading-relaxed">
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
          <section
            role="alert"
            className="border-danger/50 bg-danger-soft text-danger cyber-cut border px-5 py-4 font-mono text-[13px]"
          >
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
