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
      className="border-line bg-subtle hover:border-faint focus-visible:outline-accent relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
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
          className="text-ink group-hover:text-accent text-lg font-semibold uppercase transition-colors"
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
    <li className="group border-line bg-surface hover:bg-page rounded-xl border p-4 transition-colors">
      <div className="flex items-center gap-3.5">
        <ProfileAvatar profile={profile} />
        <div className="min-w-0 flex-1">
          <a
            href={`/u/${profile.username}`}
            className="text-ink hover:text-accent block truncate text-sm font-semibold transition-colors"
          >
            {profile.display_name ?? profile.username}
          </a>
          <p className="text-muted mt-0.5 truncate text-xs">@{profile.username}</p>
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
          <h2 id="friends-people-heading" className="text-ink text-lg font-bold tracking-tight">
            {title}
          </h2>
          <p className="text-muted mt-0.5 text-xs">{subtitle}</p>
        </div>
        <span className="bg-subtle text-muted rounded-full px-3 py-1 text-[11px] font-semibold tabular-nums">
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
          className="border-line-soft bg-surface flex animate-pulse items-center gap-3.5 rounded-xl border p-4"
        >
          <div className="bg-subtle h-14 w-14 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="bg-subtle h-3.5 w-1/2 rounded" />
            <div className="bg-line-soft h-3 w-1/3 rounded" />
          </div>
          <div className="bg-subtle h-8 w-20 rounded-lg" />
        </div>
      ))}
    </div>
  );
}

function EmptyState() {
  return (
    <section className="border-line bg-surface rounded-xl border border-dashed px-6 py-12 text-center">
      <span className="bg-subtle text-ink mx-auto flex h-12 w-12 items-center justify-center rounded-full">
        <Users className="h-5 w-5" aria-hidden="true" />
      </span>
      <h2 className="text-ink mt-4 text-lg font-semibold">No one here yet</h2>
      <p className="text-muted mx-auto mt-2 max-w-sm text-sm leading-relaxed">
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
    <main className="bg-page h-full min-w-0 flex-1 overflow-y-auto px-7 py-6 font-sans">
      <div className="mx-auto max-w-4xl space-y-7">
        <header className="border-line border-b pb-5">
          <h1 className="text-ink text-3xl font-bold tracking-tight">Friends</h1>
          <p className="text-muted mt-1.5 max-w-md text-sm leading-relaxed">
            Follow people you trust and keep up with what they are listening to.
          </p>
        </header>

        {authStatus === "loading" ? (
          <PeopleSkeleton />
        ) : !signedIn ? (
          <section className="border-line bg-surface rounded-xl border border-dashed px-6 py-12 text-center">
            <span className="bg-subtle text-ink mx-auto flex h-12 w-12 items-center justify-center rounded-full">
              <Users className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="text-ink mt-4 text-lg font-semibold">Your circle starts here</h2>
            <p className="text-muted mx-auto mt-2 max-w-sm text-sm leading-relaxed">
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
            className="border-danger/20 bg-danger-soft text-danger rounded-lg border px-4 py-3 text-sm"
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
