import { useEffect, useId, useRef, useState } from "react";
import { MotionConfig, motion } from "framer-motion";
import {
  ExternalLink,
  LogIn,
  LogOut,
  Repeat,
  User as UserIcon,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

import { useAuth } from "../auth/AuthContext";
import { ApiError } from "../lib/api";
import { InteropPanel } from "../profile/InteropPanel";
import type { RepeatMode } from "../types/music";
import { LoadingSignal } from "./ui/LoadingSignal";

interface SettingsPanelProps {
  onClose: () => void;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeatMode: RepeatMode;
  onVolumeChange: (volume: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onLogin: () => void;
}

const SECTION_HEADING = "text-magenta font-mono text-[12px] font-bold tracking-[0.22em] uppercase";

const primaryButton =
  "inline-flex cursor-pointer items-center justify-center gap-1.5 border border-accent/50 bg-accent-soft px-3.5 py-2 font-mono text-[13px] font-bold tracking-[0.1em] text-accent uppercase transition-colors hover:border-accent hover:bg-[#0a3d50] hover:text-ink focus-visible:outline-accent focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButton =
  "inline-flex cursor-pointer items-center justify-center gap-1.5 border border-line bg-subtle px-3.5 py-2 font-mono text-[13px] font-bold tracking-[0.1em] text-ink uppercase transition-colors hover:border-magenta hover:text-magenta focus-visible:outline-accent focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

const REPEAT_LABEL: Record<RepeatMode, string> = {
  OFF: "Off",
  ALL: "All",
  ONE: "One",
};

function describeSettingsError(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return "Could not update settings. Please try again.";
}

function SettingsSwitch({
  label,
  description,
  checked,
  disabled = false,
  busy = false,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  busy?: boolean;
  onChange: () => void;
}) {
  const id = useId();
  const labelId = `${id}-label`;
  const descriptionId = `${id}-description`;

  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p id={labelId} className="text-ink font-mono text-xs font-bold">
          {label}
        </p>
        <p id={descriptionId} className="text-muted mt-0.5 font-mono text-[14px] leading-snug">
          {description}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        aria-describedby={descriptionId}
        aria-busy={busy || undefined}
        onClick={onChange}
        disabled={disabled || busy}
        className={`focus-visible:outline-accent relative mt-0.5 h-6 w-11 shrink-0 cursor-pointer rounded-none border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
          checked ? "border-accent bg-accent-soft" : "border-line bg-subtle"
        }`}
      >
        <span
          aria-hidden="true"
          className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-none shadow-sm transition-transform ${
            checked
              ? "bg-accent translate-x-5 shadow-[0_0_10px_rgba(0,240,255,0.7)]"
              : "bg-muted translate-x-0"
          }`}
        />
      </button>
    </div>
  );
}

export function SettingsPanel({
  onClose,
  volume,
  muted,
  shuffle,
  repeatMode,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
  onLogin,
}: SettingsPanelProps) {
  const { user, status: authStatus, setPublic, setImportsPrivate, logout } = useAuth();
  const panelRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [privacyBusy, setPrivacyBusy] = useState<"public" | "imports" | null>(null);
  const [privacyError, setPrivacyError] = useState<string | null>(null);
  const [logoutBusy, setLogoutBusy] = useState(false);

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
      if (!panel) return;
      const focusable = Array.from(
        panel.querySelectorAll<HTMLElement>(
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

  async function updatePrivacy(kind: "public" | "imports") {
    if (privacyBusy !== null || !user) return;
    setPrivacyError(null);
    setPrivacyBusy(kind);
    try {
      if (kind === "public") {
        await setPublic(!user.is_public);
      } else {
        await setImportsPrivate(!user.imports_private);
      }
    } catch (error) {
      setPrivacyError(describeSettingsError(error));
    } finally {
      setPrivacyBusy(null);
    }
  }

  async function handleLogout() {
    if (logoutBusy) return;
    setLogoutBusy(true);
    await logout().catch(() => undefined);
    setLogoutBusy(false);
    onClose();
  }

  const displayName = user ? (user.display_name ?? user.username) : "";
  const volumePercent = Math.round(volume * 100);

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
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
          id="settings-panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-title"
          tabIndex={-1}
          initial={{ x: "100%" }}
          animate={{ x: 0, transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] } }}
          exit={{ x: "100%", transition: { duration: 0.28, ease: [0.4, 0, 1, 1] } }}
          className="bg-page text-ink relative flex h-full w-full max-w-xl flex-col overflow-y-auto px-6 py-6 shadow-[-24px_0_60px_rgba(0,0,0,0.5)] outline-none sm:px-8"
        >
          <header className="mb-8 flex items-start justify-between gap-4">
            <div>
              <p className="text-magenta font-mono text-[12px] font-bold tracking-[0.22em] uppercase">
                Control deck
              </p>
              <h2
                id="settings-title"
                className="text-ink font-display text-3xl font-black tracking-[-0.01em] uppercase"
              >
                Settings
              </h2>
              <p className="text-muted mt-2 text-sm">
                Account, privacy, imports, and how your music plays.
              </p>
            </div>
            <button
              ref={closeRef}
              type="button"
              aria-label="Close settings"
              onClick={onClose}
              className="text-muted hover:text-magenta focus-visible:outline-accent inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </header>

          <div className="space-y-9 pb-4">
            <section aria-labelledby="settings-account-heading" className="space-y-4">
              <h3 id="settings-account-heading" className={SECTION_HEADING}>
                Account
              </h3>

              {authStatus === "loading" ? (
                <LoadingSignal label="Loading account" />
              ) : user ? (
                <>
                  <div className="flex items-center gap-4">
                    <div className="border-magenta bg-subtle text-magenta flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border">
                      {user.avatar_url ? (
                        <img src={user.avatar_url} alt="" className="h-full w-full object-cover" />
                      ) : user.username ? (
                        <span
                          aria-hidden="true"
                          className="font-display text-xl font-bold uppercase"
                        >
                          {user.username.charAt(0)}
                        </span>
                      ) : (
                        <UserIcon className="h-6 w-6" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-ink font-display truncate text-lg font-bold uppercase">
                        {displayName}
                      </p>
                      <p className="text-muted truncate font-mono text-[14px]">@{user.username}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <a
                      href={`/u/${user.username}`}
                      onClick={onClose}
                      className={`${primaryButton} no-underline`}
                    >
                      View profile
                      <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleLogout()}
                      disabled={logoutBusy}
                      className={secondaryButton}
                    >
                      <LogOut aria-hidden="true" className="h-3.5 w-3.5" />
                      {logoutBusy ? "Signing out…" : "Sign out"}
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  <p className="text-muted text-sm leading-relaxed">
                    You&apos;re browsing as a guest. Sign in to sync your profile, privacy choices,
                    and listening history.
                  </p>
                  <button type="button" onClick={onLogin} className={primaryButton}>
                    <LogIn aria-hidden="true" className="h-3.5 w-3.5" />
                    Sign in
                  </button>
                </div>
              )}
            </section>

            <section aria-labelledby="settings-privacy-heading" className="space-y-4">
              <h3 id="settings-privacy-heading" className={SECTION_HEADING}>
                Privacy
              </h3>

              {user ? (
                <div className="space-y-5">
                  <SettingsSwitch
                    label="Public profile"
                    description="Let other listeners see your profile, favorites, and app scrobbles."
                    checked={user.is_public}
                    disabled={privacyBusy !== null}
                    busy={privacyBusy === "public"}
                    onChange={() => void updatePrivacy("public")}
                  />
                  <SettingsSwitch
                    label="Keep imported listens private"
                    description="Imported listens and now-playing stay hidden from other listeners."
                    checked={user.imports_private}
                    disabled={privacyBusy !== null}
                    busy={privacyBusy === "imports"}
                    onChange={() => void updatePrivacy("imports")}
                  />
                  {privacyError && (
                    <p role="alert" className="text-danger font-mono text-[13px]">
                      {privacyError}
                    </p>
                  )}
                </div>
              ) : authStatus === "loading" ? (
                <LoadingSignal label="Loading privacy" />
              ) : (
                <p className="text-muted font-mono text-sm">
                  Sign in to control your profile and imported-listens privacy.
                </p>
              )}
            </section>

            <section aria-labelledby="settings-playback-heading" className="space-y-5">
              <h3 id="settings-playback-heading" className={SECTION_HEADING}>
                Playback
              </h3>

              <div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <label htmlFor="settings-volume" className="text-ink font-mono text-xs font-bold">
                    Volume
                  </label>
                  <span className="text-muted font-mono text-xs tabular-nums">
                    {muted ? "Muted" : `${volumePercent}%`}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    aria-label={muted ? "Unmute" : "Mute"}
                    onClick={onToggleMute}
                    className="text-ink-2 hover:text-accent focus-visible:outline-accent inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    {muted ? (
                      <VolumeX className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Volume2 className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                  <input
                    id="settings-volume"
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={volumePercent}
                    onChange={(event) => onVolumeChange(Number(event.target.value) / 100)}
                    className="accent-accent h-1.5 min-w-0 flex-1 cursor-pointer"
                  />
                </div>
              </div>

              <SettingsSwitch
                label="Shuffle playback"
                description="Play the queue in a randomized order."
                checked={shuffle}
                onChange={onToggleShuffle}
              />

              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p id="settings-repeat-label" className="text-ink font-mono text-xs font-bold">
                    Repeat mode
                  </p>
                  <p
                    id="settings-repeat-description"
                    className="text-muted mt-0.5 font-mono text-[14px] leading-snug"
                  >
                    Cycle through off, queue repeat, and single-track repeat.
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Change repeat mode"
                  aria-describedby="settings-repeat-description"
                  onClick={onCycleRepeat}
                  className={`${secondaryButton} mt-0.5 shrink-0`}
                >
                  <Repeat aria-hidden="true" className="h-3.5 w-3.5" />
                  {REPEAT_LABEL[repeatMode]}
                </button>
              </div>
            </section>

            {user && <InteropPanel embedded />}

            {!user && authStatus !== "loading" && (
              <section aria-labelledby="settings-connections-heading" className="space-y-2">
                <h3 id="settings-connections-heading" className={SECTION_HEADING}>
                  Scrobbling &amp; imports
                </h3>
                <p className="text-muted font-mono text-sm">
                  Sign in to connect ListenBrainz, import Spotify history, or sync Last.fm.
                </p>
              </section>
            )}
          </div>
        </motion.aside>
      </motion.div>
    </MotionConfig>
  );
}
