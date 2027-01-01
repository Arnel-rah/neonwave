import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { Bell, Check, CircleAlert, LogIn, X } from "lucide-react";

import { useNotifications } from "../notifications/useNotifications";
import { formatDateTime } from "../profile/format";
import type { AppNotification } from "../types/notifications";
import { Button } from "./ui/Button";
import { IconButton } from "./ui/IconButton";
import { LoadingSignal } from "./ui/LoadingSignal";

interface NotificationBellProps {
  enabled: boolean;
  active?: boolean;
  onLogin: () => void;
}

const textButton =
  "text-accent hover:text-accent-hover focus-visible:outline-accent cursor-pointer rounded-full px-2 py-1 font-sans text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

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

function NotificationAvatar({ notification }: { notification: AppNotification }) {
  const label = notification.actor_display_name ?? notification.actor_username;
  return (
    <span className="relative block shrink-0">
      {notification.actor_avatar_url ? (
        <img
          src={notification.actor_avatar_url}
          alt=""
          loading="lazy"
          className="border-magenta group-hover:border-accent h-11 w-11 rounded-full border object-cover transition-colors"
        />
      ) : (
        <span
          aria-hidden="true"
          className="border-magenta bg-subtle text-magenta group-hover:border-accent group-hover:text-accent font-display flex h-11 w-11 items-center justify-center rounded-full border text-base font-black uppercase transition-colors"
        >
          {label.slice(0, 1)}
        </span>
      )}
      {notification.read_at === null && (
        <span
          aria-hidden="true"
          className="bg-magenta ring-page absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2"
        />
      )}
    </span>
  );
}

interface NotificationToastData {
  message: string;
  canRetry: boolean;
  onRetry: () => void;
  onDismiss?: () => void;
}

function NotificationToast({ message, canRetry, onRetry, onDismiss }: NotificationToastData) {
  return (
    <motion.div
      role="alert"
      aria-live="assertive"
      initial={{ opacity: 0, y: 18, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 12, scale: 0.97 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="border-danger bg-surface text-ink fixed right-4 bottom-4 z-[90] flex w-[min(20rem,calc(100vw-2rem))] items-start gap-3 border border-l-2 px-3.5 py-3 shadow-[0_0_28px_rgba(255,56,96,0.22)] sm:right-6 sm:bottom-6"
    >
      <span
        aria-hidden="true"
        className="border-danger/50 bg-danger-soft text-danger mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center border"
      >
        <CircleAlert className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-danger font-mono text-[11px] font-bold tracking-[0.18em] uppercase">
          Signal error
        </p>
        <p className="text-ink-2 mt-1 text-[13px] leading-snug break-words">{message}</p>
        {canRetry && (
          <button type="button" onClick={onRetry} className={`${textButton} mt-2`}>
            Retry
          </button>
        )}
      </div>
      {onDismiss && (
        <button
          type="button"
          aria-label="Dismiss error"
          title="Dismiss"
          onClick={onDismiss}
          className="text-muted hover:text-danger focus-visible:outline-accent -mt-1 -mr-1 inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </motion.div>
  );
}

interface NotificationPanelProps {
  enabled: boolean;
  items: AppNotification[];
  unreadCount: number;
  loading: boolean;
  error: string | null;
  toast: NotificationToastData | null;
  markingId: number | null;
  markingAll: boolean;
  onClose: () => void;
  onLogin: () => void;
  onMarkRead: (notificationId: number) => void;
  onMarkAllRead: () => void;
}

function NotificationPanel({
  enabled,
  items,
  unreadCount,
  loading,
  error,
  toast,
  markingId,
  markingAll,
  onClose,
  onLogin,
  onMarkRead,
  onMarkAllRead,
}: NotificationPanelProps) {
  const scopeRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    return () => {
      previouslyFocused?.focus();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;

      const panel = panelRef.current;
      const scope = scopeRef.current;
      if (!panel || !scope) return;
      const focusable = Array.from(
        scope.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => !element.hasAttribute("hidden") && element.tabIndex >= 0);

      if (focusable.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === first || active === panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const actionsBusy = markingAll || markingId !== null;

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        ref={scopeRef}
        className="fixed inset-0 z-50 flex justify-end bg-black/60"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.24, ease: "easeOut" }}
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
      >
        <motion.aside
          ref={panelRef}
          id="notifications-panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby="notifications-title"
          tabIndex={-1}
          initial={{ x: "100%" }}
          animate={{ x: 0, transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] } }}
          exit={{ x: "100%", transition: { duration: 0.28, ease: [0.4, 0, 1, 1] } }}
          className="bg-page text-ink relative flex h-full w-full max-w-md flex-col overflow-y-auto px-6 py-6 shadow-[-24px_0_60px_rgba(0,0,0,0.5)] outline-none sm:px-8"
        >
          <header className="mb-6 flex items-start justify-between gap-4">
            <div>
              <p className="text-magenta font-mono text-[12px] font-bold tracking-[0.22em] uppercase">
                Signal log
              </p>
              <h2
                id="notifications-title"
                className="text-ink font-display text-3xl font-black tracking-[-0.01em] uppercase"
              >
                Notifications
              </h2>
              <p className="text-muted mt-2 text-sm">
                {enabled
                  ? unreadCount > 0
                    ? `${unreadCount} unread ${unreadCount === 1 ? "notification" : "notifications"}`
                    : "You're all caught up."
                  : "Updates from your circle."}
              </p>
            </div>
            <button
              ref={closeRef}
              type="button"
              aria-label="Close notifications"
              onClick={onClose}
              className="text-muted hover:text-magenta focus-visible:outline-accent inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </header>

          {!enabled ? (
            <div className="space-y-4">
              <p className="text-muted text-sm leading-relaxed">
                Sign in to see when other listeners follow you and keep up with your circle.
              </p>
              <Button variant="primary" size="sm" className="gap-1.5" onClick={onLogin}>
                <LogIn aria-hidden="true" className="h-3.5 w-3.5" />
                Sign in
              </Button>
            </div>
          ) : (
            <div className="flex-1 pb-4">
              {(unreadCount > 0 || markingAll) && (
                <div className="mb-4 flex justify-end">
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    disabled={actionsBusy}
                    className={textButton}
                  >
                    {markingAll ? "Marking…" : "Mark all read"}
                  </button>
                </div>
              )}

              {loading ? (
                <LoadingSignal label="Loading notifications" className="py-6" />
              ) : items.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <span className="border-line text-faint mb-4 flex h-14 w-14 items-center justify-center rounded-full border">
                    <Bell className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <p className="text-ink font-mono text-sm font-bold tracking-[0.14em] uppercase">
                    {error ? "No signal" : "All quiet"}
                  </p>
                  <p className="text-muted mt-1 max-w-xs text-sm">
                    {error
                      ? "Notifications are unavailable right now. Try again from the alert."
                      : "When someone follows you, you'll see it here."}
                  </p>
                </div>
              ) : (
                <ul aria-label="Notifications list" className="space-y-1">
                  {items.map((notification) => {
                    const unread = notification.read_at === null;
                    const actorName =
                      notification.actor_display_name ?? notification.actor_username;
                    const profileHref = `/u/${notification.actor_username}`;
                    const handleOpen = () => {
                      if (unread) onMarkRead(notification.id);
                      onClose();
                    };

                    return (
                      <li key={notification.id} className="flex items-start gap-2 px-1 py-3">
                        <a
                          href={profileHref}
                          onClick={handleOpen}
                          className="group focus-visible:outline-accent flex min-w-0 flex-1 items-start gap-3 focus-visible:outline-2 focus-visible:outline-offset-2"
                        >
                          <NotificationAvatar notification={notification} />
                          <span className="min-w-0 flex-1">
                            <span className="text-ink-2 block text-sm leading-snug">
                              <span
                                className={`font-bold transition-colors ${
                                  unread
                                    ? "text-accent group-hover:text-magenta"
                                    : "text-ink group-hover:text-magenta"
                                }`}
                              >
                                {actorName}
                              </span>{" "}
                              {notification.kind === "follow"
                                ? "started following you."
                                : "sent an update."}
                            </span>
                            <span className="text-muted mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[12px]">
                              <span>@{notification.actor_username}</span>
                              <span aria-hidden="true">·</span>
                              <time
                                dateTime={notification.created_at}
                                title={formatDateTime(notification.created_at)}
                              >
                                {formatRelativeTime(notification.created_at)}
                              </time>
                              {unread && <span className="sr-only">Unread</span>}
                            </span>
                          </span>
                        </a>
                        {unread && (
                          <button
                            type="button"
                            aria-label={`Mark notification from @${notification.actor_username} as read`}
                            title="Mark as read"
                            onClick={() => onMarkRead(notification.id)}
                            disabled={actionsBusy}
                            className="text-muted hover:text-accent focus-visible:outline-accent inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Check className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </motion.aside>
        <AnimatePresence>
          {toast && <NotificationToast key={`${toast.message}:${toast.canRetry}`} {...toast} />}
        </AnimatePresence>
      </motion.div>
    </MotionConfig>
  );
}

export function NotificationBell({ enabled, active = true, onLogin }: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const panelOpen = active && open;
  const {
    items,
    unreadCount,
    loading,
    error,
    actionError,
    markingId,
    markingAll,
    refresh,
    dismissActionError,
    markRead,
    markAllRead,
  } = useNotifications(enabled);
  const close = useCallback(() => setOpen(false), []);

  const toastMessage = actionError ?? error;
  const toast: NotificationToastData | null =
    enabled && toastMessage
      ? {
          message: toastMessage,
          canRetry: error !== null,
          onRetry: refresh,
          onDismiss: actionError ? dismissActionError : undefined,
        }
      : null;

  const badgeLabel =
    enabled && unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications";

  const togglePanel = () => {
    if (open) {
      setOpen(false);
      return;
    }
    setOpen(true);
    if (enabled) refresh();
  };

  return (
    <>
      <IconButton
        aria-label={badgeLabel}
        title={badgeLabel}
        aria-expanded={panelOpen}
        aria-controls="notifications-panel"
        active={panelOpen}
        className="hover:text-accent relative rounded-lg p-2"
        onClick={togglePanel}
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {enabled && unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="bg-magenta text-page absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-[10px] leading-none font-bold"
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </IconButton>

      <AnimatePresence>
        {panelOpen && (
          <NotificationPanel
            enabled={enabled}
            items={items}
            unreadCount={unreadCount}
            loading={loading}
            error={error}
            toast={toast}
            markingId={markingId}
            markingAll={markingAll}
            onClose={close}
            onLogin={onLogin}
            onMarkRead={(notificationId) => void markRead(notificationId)}
            onMarkAllRead={() => void markAllRead()}
          />
        )}
      </AnimatePresence>

      {!panelOpen && (
        <MotionConfig reducedMotion="user">
          <AnimatePresence>
            {toast && <NotificationToast key={`${toast.message}:${toast.canRetry}`} {...toast} />}
          </AnimatePresence>
        </MotionConfig>
      )}
    </>
  );
}
