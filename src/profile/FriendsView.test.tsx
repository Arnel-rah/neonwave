import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "../lib/api";
import { FriendsView } from "./FriendsView";

const apiState = vi.hoisted(() => ({
  data: null as {
    friends: {
      username: string;
      display_name: string | null;
      avatar_url: string | null;
      is_public: boolean;
    }[];
    suggestions: {
      username: string;
      display_name: string | null;
      avatar_url: string | null;
      is_public: boolean;
    }[];
  } | null,
  error: null as Error | null,
  loading: false,
}));

vi.mock("./useApi", () => ({
  useApi: () => ({
    data: apiState.data,
    error: apiState.error,
    loading: apiState.loading,
  }),
}));

describe("FriendsView", () => {
  beforeEach(() => {
    apiState.data = null;
    apiState.error = null;
    apiState.loading = false;
  });

  afterEach(() => {
    cleanup();
  });

  it("shows followed friends as simple rows with follow controls", () => {
    apiState.data = {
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

    render(<FriendsView authStatus="authenticated" signedIn onLogin={vi.fn()} />);

    expect(screen.getByRole("heading", { name: "Your friends" })).toBeTruthy();
    const alice = screen.getByRole("link", { name: "Profile: @alice" });
    expect(alice.closest("li")?.className).not.toContain("bg-surface");
    expect(alice.closest("li")?.className).not.toContain("border-b");
    expect(alice.closest("ul")?.className).toContain("space-y-3");
    expect(alice.getAttribute("href")).toBe("/u/alice");
    expect(alice.getAttribute("title")).toBe("Alice (@alice)");
    expect(alice.querySelector("img")?.getAttribute("src")).toBe("https://example.com/alice.jpg");
    expect(screen.getByRole("link", { name: "Alice" }).getAttribute("href")).toBe("/u/alice");

    const bob = screen.getByRole("link", { name: "Profile: @bob" });
    expect(bob.getAttribute("href")).toBe("/u/bob");
    expect(bob.textContent).toBe("b");
    expect(bob.querySelector("img")).toBeNull();
    expect(screen.getByRole("link", { name: "bob" }).getAttribute("href")).toBe("/u/bob");

    expect(screen.getAllByRole("button", { name: "Following" })).toHaveLength(2);
    expect(screen.queryByRole("heading", { name: "People you may know" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Recent activity" })).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("shows suggested profiles with follow controls and no friends heading", () => {
    apiState.data = {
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

    render(<FriendsView authStatus="authenticated" signedIn onLogin={vi.fn()} />);

    expect(screen.getByRole("heading", { name: "People you may know" })).toBeTruthy();
    const charlie = screen.getByRole("link", { name: "Profile: @charlie" });
    expect(charlie.getAttribute("href")).toBe("/u/charlie");
    expect(charlie.textContent).toBe("c");
    expect(screen.getByRole("button", { name: "Follow" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Your friends" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Recent activity" })).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("shows the empty state without a username lookup field", () => {
    apiState.data = { friends: [], suggestions: [] };

    render(<FriendsView authStatus="authenticated" signedIn onLogin={vi.fn()} />);

    expect(screen.getByText("No one here yet")).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByLabelText("Find someone by username")).toBeNull();
  });

  it("shows a friends-specific error instead of a user lookup message", () => {
    apiState.error = new ApiError(404, "not_found", "not found");

    render(<FriendsView authStatus="authenticated" signedIn onLogin={vi.fn()} />);

    expect(screen.getByRole("alert").textContent).toBe(
      "Could not load friends. Please try again in a moment.",
    );
    expect(screen.queryByText("User not found.")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("keeps the sign-in prompt for anonymous visitors", () => {
    const onLogin = vi.fn();
    render(<FriendsView authStatus="anonymous" signedIn={false} onLogin={onLogin} />);

    expect(screen.getByRole("heading", { name: "Your circle starts here" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(onLogin).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("textbox")).toBeNull();
  });
});
