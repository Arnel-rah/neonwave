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
      <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-5">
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
      <div className="space-y-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-5">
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
        <ul className="space-y-2.5">
          {suggestions.slice(0, 4).map((profile) => (
            <li key={profile.username} className="flex items-center gap-3">
              <SocialAvatar profile={profile} size="md" />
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
      <ul className="flex max-h-64 flex-wrap gap-x-5 gap-y-4 overflow-y-auto pr-1">
        {friends.map((profile) => (
          <li key={profile.username} className="flex w-24 flex-col items-center gap-2 text-center">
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
        <ul className="space-y-1">
          {items.slice(0, 5).map((item) => (
            <li
              key={item.id}
              className="hover:bg-subtle/60 group flex items-center gap-3 rounded-xl px-2 py-2 transition-colors"
            >
              <SocialAvatar
                profile={{
                  username: item.username,
                  display_name: item.display_name,
                  avatar_url: item.avatar_url,
                  is_public: true,
                }}
                size="sm"
              />
              <div className="min-w-0 flex-1">
                <p className="text-muted truncate font-mono text-[13px]">
                  <a
                    href={`/u/${item.username}`}
                    className="text-accent hover:text-magenta font-bold transition-colors"
                  >
                    @{item.username}
                  </a>{" "}
                  scrobbled
                </p>
                <p className="text-ink font-display truncate text-[14px] font-bold tracking-[0.02em] uppercase">
                  {item.title}
                </p>
                <p className="text-muted truncate font-mono text-[13px]">
                  {item.artist} · {item.album}
                </p>
              </div>
              <div className="hidden shrink-0 text-right sm:block">
                <span className="text-muted block font-mono text-[13px] tabular-nums">
                  {formatRelativeTime(item.played_at)}
                </span>
              </div>
              <Cover
                url={item.cover_url}
                alt={item.title}
                className="border-line h-12 w-12 rounded-lg border transition-transform duration-200 group-hover:scale-105"
              />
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
    <section aria-labelledby="home-social-heading" className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-magenta font-mono text-[12px] font-bold tracking-[0.24em] uppercase">
            Music circle
          </p>
          <h2
            id="home-social-heading"
            className="text-ink font-display text-2xl font-black tracking-[-0.01em] uppercase"
          >
            Friends &amp; scrobbles
          </h2>
        </div>
        {signedIn && (
          <button
            type="button"
            onClick={onOpenFriends}
            className="group text-muted hover:text-accent focus-visible:outline-accent inline-flex cursor-pointer items-center gap-1.5 rounded-full px-1 font-mono text-[12px] font-bold tracking-[0.16em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-4"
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
        <div className="relative overflow-hidden rounded-2xl border border-white/[0.07] bg-gradient-to-br from-white/[0.04] to-transparent p-6">
          <div
            aria-hidden="true"
            className="bg-magenta/10 pointer-events-none absolute -top-16 -right-10 h-40 w-40 rounded-full blur-3xl"
          />
          <div className="relative flex flex-wrap items-center justify-between gap-4">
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
        <div className="grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)]">
          <div className="relative overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5 transition-colors hover:border-white/[0.1]">
            <div
              aria-hidden="true"
              className="bg-magenta/[0.05] pointer-events-none absolute -top-20 -left-16 h-40 w-40 rounded-full blur-3xl"
            />
            <div className="relative">
              <PeoplePanel
                friends={friendsApi.data?.friends ?? []}
                suggestions={friendsApi.data?.suggestions ?? []}
                loading={friendsApi.loading}
                error={friendsApi.error}
                onChanged={refreshSocial}
              />
            </div>
          </div>
          <div className="relative overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5 transition-colors hover:border-white/[0.1]">
            <div
              aria-hidden="true"
              className="bg-accent/[0.05] pointer-events-none absolute -top-20 -right-16 h-40 w-40 rounded-full blur-3xl"
            />
            <div className="relative">
              <FeedPanel
                items={feedApi.data?.items ?? []}
                loading={feedApi.loading}
                error={feedApi.error}
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
