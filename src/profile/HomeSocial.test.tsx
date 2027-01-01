import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { FeedItem, FriendsData } from "../types/profile";
import { HomeSocial } from "./HomeSocial";

const apiState = vi.hoisted(() => ({
  friendsData: null as FriendsData | null,
  friendsError: null as Error | null,
  friendsLoading: false,
  feedData: null as { items: FeedItem[] } | null,
  feedError: null as Error | null,
  feedLoading: false,
}));

vi.mock("./useApi", () => ({
  useApi: (path: string | null) => {
    if (path === "/friends") {
      return {
        data: apiState.friendsData,
        error: apiState.friendsError,
        loading: apiState.friendsLoading,
      };
    }
    if (path?.startsWith("/feed")) {
      return {
        data: apiState.feedData,
        error: apiState.feedError,
        loading: apiState.feedLoading,
      };
    }
    return { data: null, error: null, loading: false };
  },
}));

describe("HomeSocial", () => {
  beforeEach(() => {
    apiState.friendsData = { friends: [], suggestions: [] };
    apiState.friendsError = null;
    apiState.friendsLoading = false;
    apiState.feedData = { items: [] };
    apiState.feedError = null;
    apiState.feedLoading = false;
  });

  afterEach(() => {
    cleanup();
  });

  it("shows friends with round magenta avatars and the scrobble feed", () => {
    const onOpenFriends = vi.fn();
    apiState.friendsData = {
      friends: [
        {
          username: "alice",
          display_name: "Alice",
          avatar_url: "https://example.com/alice.jpg",
          is_public: true,
        },
        {
          username: "bob",
          display_name: null,
          avatar_url: null,
          is_public: true,
        },
      ],
      suggestions: [],
    };
    apiState.feedData = {
      items: [
        {
          id: 7,
          username: "alice",
          display_name: "Alice",
          avatar_url: "https://example.com/alice.jpg",
          played_at: new Date(Date.now() - 5 * 60_000).toISOString(),
          listened_s: 90,
          title: "Night Drive",
          artist: "Neon Wave",
          album: "After Hours",
          duration_s: 200,
          cover_url: "https://example.com/cover.jpg",
        },
      ],
    };

    render(
      <HomeSocial authStatus="authenticated" onLogin={vi.fn()} onOpenFriends={onOpenFriends} />,
    );

    expect(screen.getByRole("heading", { name: "Friends & scrobbles" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Your friends" })).toBeTruthy();

    const aliceAvatar = screen.getAllByRole("link", { name: "Profile: @alice" })[0];
    expect(aliceAvatar.getAttribute("href")).toBe("/u/alice");
    const aliceImage = aliceAvatar.querySelector("img");
    expect(aliceImage?.getAttribute("src")).toBe("https://example.com/alice.jpg");
    expect(aliceImage?.className).toContain("rounded-full");
    expect(aliceImage?.className).toContain("border-magenta");

    const bobAvatar = screen.getByRole("link", { name: "Profile: @bob" });
    expect(bobAvatar.textContent).toBe("b");
    expect(bobAvatar.firstElementChild?.className).toContain("rounded-full");
    expect(bobAvatar.firstElementChild?.className).toContain("border-magenta");

    expect(screen.getByText("Night Drive")).toBeTruthy();
    expect(screen.getByText("Neon Wave · After Hours")).toBeTruthy();
    expect(screen.getByText("5m ago")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Open circle" }));
    expect(onOpenFriends).toHaveBeenCalledTimes(1);
  });

  it("offers people to follow when the circle is empty", () => {
    apiState.friendsData = {
      friends: [],
      suggestions: [
        {
          username: "charlie",
          display_name: "Charlie",
          avatar_url: null,
          is_public: true,
        },
      ],
    };

    render(<HomeSocial authStatus="authenticated" onLogin={vi.fn()} onOpenFriends={vi.fn()} />);

    expect(screen.getByRole("heading", { name: "Find your circle" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Follow" })).toBeTruthy();
    const profileLink = screen.getByRole("link", { name: "Profile: @charlie" });
    expect(profileLink.getAttribute("href")).toBe("/u/charlie");
    const profileRow = profileLink.closest("li");
    const profileList = profileLink.closest("ul");
    expect(profileRow?.className).toContain("rounded-full");
    expect(profileRow?.className).not.toContain("border-line-soft");
    expect(profileRow?.className).not.toContain("rounded-xl");
    expect(profileRow?.className).not.toContain("hover:bg-");
    expect(profileList?.className).not.toContain("border-y");
    expect(screen.getByText("No scrobbles yet")).toBeTruthy();
  });

  it("invites anonymous visitors to sign in", () => {
    const onLogin = vi.fn();
    render(<HomeSocial authStatus="anonymous" onLogin={onLogin} onOpenFriends={vi.fn()} />);

    expect(screen.getByText("Join the music circle")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(onLogin).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("heading", { name: "Your friends" })).toBeNull();
  });
});
