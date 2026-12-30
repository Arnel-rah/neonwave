import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { NotificationBell } from "./NotificationBell";
import type { AppNotification } from "../types/notifications";

const apiMock = vi.hoisted(() => vi.fn<(path: string, init?: RequestInit) => Promise<unknown>>());

vi.mock("../lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/api")>();
  return { ...actual, api: apiMock };
});

function notification(overrides: Partial<AppNotification> = {}): AppNotification {
  return {
    id: 7,
    kind: "follow",
    created_at: new Date().toISOString(),
    read_at: null,
    actor_username: "yumei",
    actor_display_name: "Yumei",
    actor_avatar_url: null,
    ...overrides,
  };
}

describe("NotificationBell", () => {
  beforeEach(() => {
    apiMock.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it("shows unread badge and opens the notification panel", async () => {
    apiMock.mockImplementation(async (path) => {
      if (path === "/notifications?limit=30") {
        return { items: [notification()], unread_count: 1 };
      }
      return undefined;
    });

    render(<NotificationBell enabled onLogin={vi.fn()} />);

    const trigger = await screen.findByRole("button", { name: "Notifications, 1 unread" });
    expect(apiMock).toHaveBeenCalledWith("/notifications?limit=30");
    fireEvent.click(trigger);

    const dialog = await screen.findByRole("dialog", { name: "Notifications" });
    expect(within(dialog).getByText("1 unread notification")).toBeTruthy();
    expect(within(dialog).getByText("Yumei")).toBeTruthy();
    expect(within(dialog).getByText("@yumei")).toBeTruthy();
    expect(within(dialog).getByText(/started following you/)).toBeTruthy();
    expect(within(dialog).getByRole("link", { name: /Yumei/ }).getAttribute("href")).toBe(
      "/u/yumei",
    );
    expect(
      within(dialog).getByRole("button", { name: "Mark notification from @yumei as read" }),
    ).toBeTruthy();

    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("marks one notification as read", async () => {
    apiMock.mockImplementation(async (path, init) => {
      if (path === "/notifications?limit=30" && !init?.method) {
        return {
          items: [
            notification({ id: 7 }),
            notification({ id: 8, actor_username: "mika", actor_display_name: "Mika" }),
          ],
          unread_count: 2,
        };
      }
      return undefined;
    });

    render(<NotificationBell enabled onLogin={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: "Notifications, 2 unread" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Mark notification from @yumei as read" }),
    );

    await waitFor(() =>
      expect(apiMock).toHaveBeenCalledWith("/notifications/7/read", { method: "POST" }),
    );
    expect(screen.getByRole("button", { name: "Notifications, 1 unread" })).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Mark notification from @yumei as read" }),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: "Mark notification from @mika as read" }),
    ).toBeTruthy();
  });

  it("marks all notifications as read", async () => {
    apiMock.mockImplementation(async (path, init) => {
      if (path === "/notifications?limit=30" && !init?.method) {
        return {
          items: [
            notification({ id: 7 }),
            notification({ id: 8, actor_username: "mika", actor_display_name: "Mika" }),
          ],
          unread_count: 2,
        };
      }
      return undefined;
    });

    render(<NotificationBell enabled onLogin={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: "Notifications, 2 unread" }));
    fireEvent.click(await screen.findByRole("button", { name: "Mark all read" }));

    await waitFor(() =>
      expect(apiMock).toHaveBeenCalledWith("/notifications/read-all", { method: "POST" }),
    );
    expect(screen.getByRole("button", { name: "Notifications" })).toBeTruthy();
    expect(screen.getByText("You're all caught up.")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Mark notification from @yumei as read" }),
    ).toBeNull();
  });

  it("shows a load error and retries", async () => {
    let fail = true;
    apiMock.mockImplementation(async (path) => {
      if (path === "/notifications?limit=30") {
        if (fail) throw new Error("Service unavailable");
        return { items: [notification()], unread_count: 1 };
      }
      return undefined;
    });

    render(<NotificationBell enabled onLogin={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Service unavailable");
    expect(alert.className).toContain("fixed");
    expect(alert.className).toContain("right-4");
    expect(alert.className).toContain("bottom-4");
    expect(
      within(screen.getByRole("dialog", { name: "Notifications" })).queryByRole("alert"),
    ).toBeNull();

    fail = false;
    fireEvent.click(within(alert).getByRole("button", { name: "Retry" }));

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Notifications, 1 unread" })).toBeTruthy(),
    );
    expect(await screen.findByText("Yumei")).toBeTruthy();
  });

  it("shows failed mark actions as a dismissible toast", async () => {
    apiMock.mockImplementation(async (path, init) => {
      if (path === "/notifications?limit=30" && !init?.method) {
        return { items: [notification()], unread_count: 1 };
      }
      if (path === "/notifications/7/read") throw new Error("Service unavailable");
      return undefined;
    });

    render(<NotificationBell enabled onLogin={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: "Notifications, 1 unread" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Mark notification from @yumei as read" }),
    );

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Could not mark notification as read.");
    expect(alert.className).toContain("fixed");
    expect(
      within(screen.getByRole("dialog", { name: "Notifications" })).queryByRole("alert"),
    ).toBeNull();

    fireEvent.click(within(alert).getByRole("button", { name: "Dismiss error" }));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(screen.getByRole("button", { name: "Notifications, 1 unread" })).toBeTruthy();
  });

  it("prompts guests to sign in without loading notifications", async () => {
    const onLogin = vi.fn();
    render(<NotificationBell enabled={false} onLogin={onLogin} />);

    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
    const dialog = await screen.findByRole("dialog", { name: "Notifications" });
    expect(
      within(dialog).getByText(/Sign in to see when other listeners follow you/i),
    ).toBeTruthy();

    fireEvent.click(within(dialog).getByRole("button", { name: "Sign in" }));
    expect(onLogin).toHaveBeenCalledTimes(1);
    expect(apiMock).not.toHaveBeenCalled();
  });
});
