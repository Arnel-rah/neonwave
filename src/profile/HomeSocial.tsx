import { useState } from "react";
import { ArrowRight, Radio, Users } from "lucide-react";

import type { AuthStatus } from "../auth/AuthContext";
import { Button } from "../components/ui/Button";
import type { FeedItem, FriendsData, ProfileCard } from "../types/profile";
import { Cover } from "./Cover";
import { FollowButton } from "./FollowButton";
import { formatDateTime } from "./format";
import { useApi } from "./useApi";

interface HomeSocialProps {
  authStatus: AuthStatus;
  onLogin: () => void;
  onOpenFriends: () => void;
}

interface SocialAvatarProps {
  profile: ProfileCard;
  size?: "sm" | "md" | "lg";
}

const AVATAR_SIZE_CLASSES: Record<NonNullable<SocialAvatarProps["size"]>, string> = {
  sm: "h-11 w-11",
  md: "h-14 w-14",
  lg: "h-16 w-16",
};

function SocialAvatar({ profile, size = "lg" }: SocialAvatarProps) {
  const label = profile.display_name
    ? `${profile.display_name} (@${profile.username})`
    : `@${profile.username}`;
  const sizeClass = AVATAR_SIZE_CLASSES[size];

  return (
    <a
      href={`/u/${profile.username}`}
      title={label}
      aria-label={`Profile: @${profile.username}`}
      className="group focus-visible:outline-accent block shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      {profile.avatar_url ? (
        <img
          src={profile.avatar_url}
          alt=""
          loading="lazy"
          className={`border-magenta group-hover:border-accent group-hover:shadow-[0_0_0_3px_rgba(var(--accent-rgb,255,255,255),0.08)] ${sizeClass} rounded-full border object-cover transition-all duration-200`}
        />
      ) : (
        <span
          aria-hidden="true"
          className={`border-magenta bg-subtle text-magenta group-hover:border-accent group-hover:text-accent font-display flex group-hover:shadow-[0_0_0_3px_rgba(var(--accent-rgb,255,255,255),0.08)] ${sizeClass} items-center justify-center rounded-full border font-black uppercase transition-all duration-200 ${
            size === "lg" ? "text-xl" : "text-base"
          }`}
        >
          {profile.username.slice(0, 1)}
        </span>
      )}
    </a>
  );
}

function formatRelativeTime(iso: string): string {
  const timestamp = new Date(iso).getTime();
  if (Number.isNaN(timestamp)) return "";

  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;

  return formatDateTime(iso);
}

function SocialSkeleton() {
  return (
    <div aria-hidden="true" className="grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)]">
      <div className="border-line-soft bg-surface/65 rounded-xl border p-5">
        <div className="bg-subtle h-4 w-28 animate-pulse rounded" />
        <div className="mt-4 flex gap-4">
          {[0, 1, 2].map((item) => (
            <div key={item} className="flex flex-col items-center gap-2">
              <div className="bg-subtle h-16 w-16 animate-pulse rounded-full" />
              <div className="bg-subtle h-3 w-14 animate-pulse rounded" />
            </div>
          ))}
        </div>
      </div>
      <div className="border-line-soft bg-surface/65 space-y-3 rounded-xl border p-5">
        <div className="bg-subtle h-4 w-32 animate-pulse rounded" />
        {[0, 1, 2].map((item) => (
          <div key={item} className="flex items-center gap-3">
            <div className="bg-subtle h-11 w-11 animate-pulse rounded-full" />
            <div className="flex-1 space-y-2">
              <div className="bg-subtle h-3.5 w-2/5 animate-pulse rounded" />
              <div className="bg-line-soft h-3 w-1/3 animate-pulse rounded" />
            </div>
            <div className="bg-subtle h-11 w-11 animate-pulse rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  );
}

function PeoplePanel({
  friends,
  suggestions,
  loading,
  error,
  onChanged,
}: {
  friends: ProfileCard[];
  suggestions: ProfileCard[];
  loading: boolean;
  error: Error | null;
  onChanged: () => void;
}) {
  const hasFriends = friends.length > 0;

  if (loading) {
    return (
      <div aria-hidden="true" className="space-y-3">
        <div className="bg-subtle h-4 w-28 animate-pulse rounded" />
        <div className="flex gap-4">
          {[0, 1, 2].map((item) => (
            <div key={item} className="flex flex-col items-center gap-2">
              <div className="bg-subtle h-16 w-16 animate-pulse rounded-full" />
              <div className="bg-subtle h-3 w-14 animate-pulse rounded" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <p
        role="alert"
        className="border-danger bg-danger-soft text-danger rounded-xl border px-4 py-3 font-mono text-[13px]"
      >
        Could not load your circle. Please try again in a moment.
      </p>
    );
  }

  if (!hasFriends && suggestions.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center py-6 text-center">
        <span className="border-magenta bg-magenta-soft text-magenta flex h-12 w-12 items-center justify-center rounded-full border">
          <Users className="h-5 w-5" aria-hidden="true" />
        </span>
        <p className="text-ink font-display mt-3 text-sm font-bold tracking-[0.05em] uppercase">
          Your circle is quiet
        </p>
        <p className="text-muted mt-1 max-w-xs font-mono text-[13px]">
          Follow music fans to see their profiles and scrobbles here.
        </p>
      </div>
    );
  }

  if (!hasFriends) {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-magenta font-mono text-[13px] font-bold tracking-[0.2em] uppercase">
            Find your circle
          </h3>
          <span className="text-muted font-mono text-[13px] tabular-nums">
            {suggestions.length}
          </span>
        </div>
        <ul className="border-line-soft flex max-w-full [scrollbar-width:none] gap-1 overflow-x-auto border-y py-2 [&::-webkit-scrollbar]:hidden">
          {suggestions.slice(0, 4).map((profile) => (
            <li
              key={profile.username}
              className="hover:bg-subtle/60 flex w-56 shrink-0 items-center gap-2.5 rounded-full px-2.5 py-2 transition-colors"
            >
              <SocialAvatar profile={profile} size="sm" />
              <div className="min-w-0 flex-1">
                <a
                  href={`/u/${profile.username}`}
                  className="text-ink hover:text-accent font-display block truncate text-[13px] font-bold tracking-[0.03em] uppercase transition-colors"
                >
                  {profile.display_name ?? profile.username}
                </a>
                <p className="text-muted truncate font-mono text-[13px]">@{profile.username}</p>
              </div>
              <FollowButton username={profile.username} following={false} onChanged={onChanged} />
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-magenta font-mono text-[13px] font-bold tracking-[0.2em] uppercase">
          Your friends
        </h3>
        <span className="text-muted font-mono text-[13px] tabular-nums">
          {friends.length} {friends.length === 1 ? "friend" : "friends"}
        </span>
      </div>
      <ul className="flex max-w-full gap-5 overflow-x-auto pb-2">
        {friends.map((profile) => (
          <li
            key={profile.username}
            className="flex w-20 shrink-0 flex-col items-center gap-2 text-center"
          >
            <SocialAvatar profile={profile} />
            <div className="max-w-full min-w-0">
              <a
                href={`/u/${profile.username}`}
                className="text-ink hover:text-accent font-display block truncate text-[13px] font-bold tracking-[0.03em] uppercase transition-colors"
              >
                {profile.display_name ?? profile.username}
              </a>
              <p className="text-muted truncate font-mono text-[13px]">@{profile.username}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function FeedPanel({
  items,
  loading,
  error,
}: {
  items: FeedItem[];
  loading: boolean;
  error: Error | null;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-accent flex items-center gap-2 font-mono text-[13px] font-bold tracking-[0.2em] uppercase">
          <Radio className="h-4 w-4" aria-hidden="true" />
          Scrobble pulse
        </h3>
        {!loading && !error && items.length > 0 && (
          <span className="text-muted font-mono text-[13px] tabular-nums">
            {Math.min(items.length, 5)} recent
          </span>
        )}
      </div>

      {loading ? (
        <div aria-hidden="true" className="space-y-3">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="flex items-center gap-3">
              <div className="bg-subtle h-11 w-11 animate-pulse rounded-full" />
              <div className="flex-1 space-y-2">
                <div className="bg-subtle h-3.5 w-2/5 animate-pulse rounded" />
                <div className="bg-line-soft h-3 w-1/3 animate-pulse rounded" />
              </div>
              <div className="bg-subtle h-11 w-11 animate-pulse rounded-lg" />
            </div>
          ))}
        </div>
      ) : error ? (
        <p
          role="alert"
          className="border-danger bg-danger-soft text-danger rounded-xl border px-4 py-3 font-mono text-[13px]"
        >
          Could not load the scrobble feed. Please try again in a moment.
        </p>
      ) : items.length === 0 ? (
        <div className="flex h-full flex-col items-center justify-center py-6 text-center">
          <span className="border-accent/40 bg-accent-soft text-accent flex h-12 w-12 items-center justify-center rounded-full border">
            <Radio className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="text-ink font-display mt-3 text-sm font-bold tracking-[0.05em] uppercase">
            No scrobbles yet
          </p>
          <p className="text-muted mt-1 max-w-xs font-mono text-[13px]">
            Listen to music and invite friends to see their activity here.
          </p>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {items.slice(0, 5).map((item) => (
            <li key={item.id} className="group min-w-0">
              <div className="border-line-soft bg-subtle relative mb-3 aspect-square overflow-hidden rounded-xl border">
                <Cover
                  url={item.cover_url}
                  alt={item.title}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                />
                <a
                  href={`/u/${item.username}`}
                  aria-label={`View @${item.username}'s profile`}
                  className="border-page bg-page/85 absolute right-2 bottom-2 flex h-9 w-9 items-center justify-center rounded-full border"
                >
                  {item.avatar_url ? (
                    <img
                      src={item.avatar_url}
                      alt=""
                      loading="lazy"
                      className="h-full w-full rounded-full object-cover"
                    />
                  ) : (
                    <span className="text-magenta flex h-full w-full items-center justify-center rounded-full text-sm font-bold">
                      {item.username.slice(0, 1)}
                    </span>
                  )}
                </a>
              </div>
              <p className="text-ink group-hover:text-accent truncate text-sm font-semibold transition-colors">
                {item.title}
              </p>
              <p className="text-muted truncate text-sm">
                {item.artist} · {item.album}
              </p>
              <p className="text-muted/80 mt-1 flex min-w-0 items-center justify-between gap-2 font-mono text-[11px]">
                <span className="truncate">
                  <a
                    href={`/u/${item.username}`}
                    className="text-magenta hover:text-accent transition-colors"
                  >
                    @{item.username}
                  </a>{" "}
                  listened
                </span>
                <span className="shrink-0">{formatRelativeTime(item.played_at)}</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function HomeSocial({ authStatus, onLogin, onOpenFriends }: HomeSocialProps) {
  const [refreshToken, setRefreshToken] = useState(0);
  const signedIn = authStatus === "authenticated";
  const friendsApi = useApi<FriendsData>(signedIn ? "/friends" : null, refreshToken);
  const feedApi = useApi<{ items: FeedItem[] }>(signedIn ? "/feed?limit=5" : null, refreshToken);

  function refreshSocial() {
    setRefreshToken((value) => value + 1);
  }

  return (
    <section aria-labelledby="home-social-heading" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-muted mb-1 text-sm">Latest listens from people you follow</p>
          <h2
            id="home-social-heading"
            className="text-ink font-display text-xl font-bold tracking-[-0.01em] sm:text-2xl"
          >
            Friends &amp; scrobbles
          </h2>
        </div>
        {signedIn && (
          <button
            type="button"
            onClick={onOpenFriends}
            className="group text-muted hover:text-accent focus-visible:outline-accent inline-flex cursor-pointer items-center gap-1.5 rounded-full px-1 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            Open circle
            <ArrowRight
              className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </button>
        )}
      </div>

      {authStatus === "loading" ? (
        <SocialSkeleton />
      ) : !signedIn ? (
        <div className="border-line-soft bg-surface/65 rounded-xl border p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <span className="border-magenta/50 bg-magenta-soft text-magenta flex h-12 w-12 shrink-0 items-center justify-center rounded-full border">
                <Users className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-ink font-display text-sm font-bold tracking-[0.04em] uppercase">
                  Join the music circle
                </p>
                <p className="text-muted mt-1 font-mono text-[13px]">
                  Sign in to follow music fans and share your scrobbles.
                </p>
              </div>
            </div>
            <Button variant="primary" size="sm" onClick={onLogin}>
              Sign in
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-7">
          <PeoplePanel
            friends={friendsApi.data?.friends ?? []}
            suggestions={friendsApi.data?.suggestions ?? []}
            loading={friendsApi.loading}
            error={friendsApi.error}
            onChanged={refreshSocial}
          />
          <FeedPanel
            items={feedApi.data?.items ?? []}
            loading={feedApi.loading}
            error={feedApi.error}
          />
        </div>
      )}
    </section>
  );
}
