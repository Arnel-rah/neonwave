import { useCallback, useEffect, useState } from "react";

import { api } from "../lib/api";
import type { AppNotification, NotificationsResponse } from "../types/notifications";

const REFRESH_INTERVAL_MS = 30_000;
const LIST_LIMIT = 30;

function describeLoadError(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return "Could not load notifications.";
}

export function useNotifications(enabled: boolean) {
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);
  const [markingId, setMarkingId] = useState<number | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const refresh = useCallback(() => {
    if (!enabled) return;
    setError(null);
    setActionError(null);
    setRefreshToken((token) => token + 1);
  }, [enabled]);

  const dismissActionError = useCallback(() => {
    setActionError(null);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    api<NotificationsResponse>(`/notifications?limit=${LIST_LIMIT}`)
      .then((response) => {
        if (cancelled) return;
        setItems(response.items);
        setUnreadCount(response.unread_count);
        setError(null);
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        setError(describeLoadError(loadError));
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, refreshToken]);

  useEffect(() => {
    if (!enabled) return;
    const refreshSilently = () => setRefreshToken((token) => token + 1);
    const interval = window.setInterval(refreshSilently, REFRESH_INTERVAL_MS);
    window.addEventListener("focus", refreshSilently);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshSilently);
    };
  }, [enabled]);

  const markRead = useCallback(
    async (notificationId: number) => {
      if (!enabled || markingId !== null || markingAll) return;
      const target = items?.find((item) => item.id === notificationId);
      if (!target || target.read_at !== null) return;

      const readAt = new Date().toISOString();
      setActionError(null);
      setMarkingId(notificationId);
      setItems(
        (current) =>
          current?.map((item) =>
            item.id === notificationId ? { ...item, read_at: readAt } : item,
          ) ?? current,
      );
      setUnreadCount((count) => Math.max(0, count - 1));

      try {
        await api<void>(`/notifications/${notificationId}/read`, { method: "POST" });
      } catch {
        setItems(
          (current) =>
            current?.map((item) =>
              item.id === notificationId ? { ...item, read_at: target.read_at } : item,
            ) ?? current,
        );
        setUnreadCount((count) => count + 1);
        setActionError("Could not mark notification as read.");
      } finally {
        setMarkingId(null);
      }
    },
    [enabled, items, markingAll, markingId],
  );

  const markAllRead = useCallback(async () => {
    if (!enabled || markingAll || markingId !== null || !items || unreadCount === 0) return;

    const previousItems = items;
    const previousUnreadCount = unreadCount;
    const readAt = new Date().toISOString();
    setActionError(null);
    setMarkingAll(true);
    setItems(
      (current) =>
        current?.map((item) => (item.read_at === null ? { ...item, read_at: readAt } : item)) ??
        current,
    );
    setUnreadCount(0);

    try {
      await api<void>("/notifications/read-all", { method: "POST" });
    } catch {
      setItems(previousItems);
      setUnreadCount(previousUnreadCount);
      setActionError("Could not mark all notifications as read.");
    } finally {
      setMarkingAll(false);
    }
  }, [enabled, items, markingAll, markingId, unreadCount]);

  return {
    items: enabled ? (items ?? []) : [],
    unreadCount: enabled ? unreadCount : 0,
    loading: enabled && items === null && error === null,
    error: enabled ? error : null,
    actionError: enabled ? actionError : null,
    markingId,
    markingAll,
    refresh,
    dismissActionError,
    markRead,
    markAllRead,
  };
}
