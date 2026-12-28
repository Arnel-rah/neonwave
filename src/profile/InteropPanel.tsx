import { useState, type FormEvent } from "react";
import { Check, Copy, Link2, RefreshCw, Trash2 } from "lucide-react";

import { useAuth } from "../auth/AuthContext";
import { api, apiRootUrl, ApiError } from "../lib/api";
import type {
  CreatedListenBrainzToken,
  LastFmImportSummary,
  LastFmStatus,
  ListenBrainzToken,
  ListenBrainzTokenList,
} from "../types/interop";
import { formatDateTime } from "./format";
import { useApi } from "./useApi";

const secondaryButton =
  "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-none border border-line bg-subtle px-3.5 py-2 font-mono text-[12px] font-bold tracking-[0.12em] text-ink uppercase transition-colors hover:border-magenta hover:text-magenta disabled:cursor-not-allowed disabled:opacity-50";

const primaryButton =
  "cyber-cut inline-flex cursor-pointer items-center justify-center gap-1.5 border border-accent/50 bg-accent-soft px-3.5 py-2 font-mono text-[13px] font-bold tracking-[0.1em] text-accent uppercase shadow-[0_0_14px_rgba(0,240,255,0.12)] transition-colors hover:border-accent hover:bg-[#0a3d50] hover:text-ink disabled:cursor-not-allowed disabled:opacity-50";

const inputClass =
  "w-full rounded-none border-2 border-line bg-page px-3 py-2 font-mono text-xs text-ink transition-colors outline-none placeholder:text-faint focus:border-accent focus:bg-surface";

function describeInteropError(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return "Could not reach the server. Please try again in a moment.";
}

function tokenLabel(token: ListenBrainzToken): string {
  return token.label || "ListenBrainz";
}

function importSummaryText(summary: LastFmImportSummary): string {
  return `Fetched ${summary.fetched} · Imported ${summary.imported} · Duplicates ${summary.duplicates} · Skipped ${summary.skipped}`;
}

export function InteropPanel() {
  const { user, setImportsPrivate } = useAuth();
  const [tokenVersion, setTokenVersion] = useState(0);
  const tokens = useApi<ListenBrainzTokenList>("/me/listenbrainz/tokens", tokenVersion);
  const [lastfmVersion, setLastfmVersion] = useState(0);
  const lastfm = useApi<LastFmStatus>("/integrations/lastfm", lastfmVersion);

  const [label, setLabel] = useState("");
  const [tokenBusy, setTokenBusy] = useState<string | null>(null);
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [newToken, setNewToken] = useState<CreatedListenBrainzToken | null>(null);
  const [copied, setCopied] = useState<"endpoint" | "token" | null>(null);

  const [lastfmUsername, setLastfmUsername] = useState("");
  const [lastfmBusy, setLastfmBusy] = useState<string | null>(null);
  const [lastfmError, setLastfmError] = useState<string | null>(null);
  const [lastfmSummary, setLastfmSummary] = useState<LastFmImportSummary | null>(null);
  const [nextBefore, setNextBefore] = useState<string | null>(null);

  const [privacyBusy, setPrivacyBusy] = useState(false);
  const [privacyError, setPrivacyError] = useState<string | null>(null);

  const endpoint = apiRootUrl("/1/submit-listens");
  const connection = lastfm.data?.connection ?? null;
  const importsPrivate = user?.imports_private ?? true;

  async function copy(value: string, kind: "endpoint" | "token") {
    try {
      if (!navigator.clipboard) return;
      await navigator.clipboard.writeText(value);
      setCopied(kind);
    } catch {
      setCopied(null);
    }
  }

  async function createToken(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (tokenBusy !== null) return;
    setTokenError(null);
    setTokenBusy("create");
    try {
      const trimmed = label.trim();
      const created = await api<CreatedListenBrainzToken>("/me/listenbrainz/tokens", {
        method: "POST",
        body: JSON.stringify(trimmed ? { label: trimmed } : {}),
      });
      setNewToken(created);
      setLabel("");
      setCopied(null);
      setTokenVersion((value) => value + 1);
    } catch (error) {
      setTokenError(describeInteropError(error));
    } finally {
      setTokenBusy(null);
    }
  }

  async function revokeToken(token: ListenBrainzToken) {
    if (tokenBusy !== null) return;
    setTokenError(null);
    setTokenBusy(`revoke-${token.id}`);
    try {
      await api<void>(`/me/listenbrainz/tokens/${token.id}`, { method: "DELETE" });
      if (newToken?.id === token.id) setNewToken(null);
      setTokenVersion((value) => value + 1);
    } catch (error) {
      setTokenError(describeInteropError(error));
    } finally {
      setTokenBusy(null);
    }
  }

  async function connectLastFm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lastfmBusy !== null) return;
    const username = lastfmUsername.trim();
    if (!username) return;
    setLastfmError(null);
    setLastfmBusy("connect");
    try {
      await api<LastFmStatus>("/integrations/lastfm", {
        method: "PUT",
        body: JSON.stringify({ username }),
      });
      setLastfmUsername("");
      setNextBefore(null);
      setLastfmSummary(null);
      setLastfmVersion((value) => value + 1);
    } catch (error) {
      setLastfmError(describeInteropError(error));
    } finally {
      setLastfmBusy(null);
    }
  }

  async function importLastFm(before: string | null) {
    if (lastfmBusy !== null) return;
    setLastfmError(null);
    setLastfmBusy(before ? "import-older" : "import-recent");
    try {
      const summary = await api<LastFmImportSummary>("/integrations/lastfm/import", {
        method: "POST",
        body: JSON.stringify(before ? { limit: 50, before } : { limit: 50 }),
      });
      setLastfmSummary(summary);
      setNextBefore(summary.next_before ?? null);
      setLastfmVersion((value) => value + 1);
    } catch (error) {
      setLastfmError(describeInteropError(error));
    } finally {
      setLastfmBusy(null);
    }
  }

  async function syncLastFm() {
    if (lastfmBusy !== null) return;
    setLastfmError(null);
    setLastfmBusy("sync");
    try {
      const summary = await api<LastFmImportSummary>("/integrations/lastfm/sync", {
        method: "POST",
      });
      setLastfmSummary(summary);
      setLastfmVersion((value) => value + 1);
    } catch (error) {
      setLastfmError(describeInteropError(error));
    } finally {
      setLastfmBusy(null);
    }
  }

  async function disconnectLastFm() {
    if (lastfmBusy !== null) return;
    setLastfmError(null);
    setLastfmBusy("disconnect");
    try {
      await api<void>("/integrations/lastfm", { method: "DELETE" });
      setNextBefore(null);
      setLastfmSummary(null);
      setLastfmVersion((value) => value + 1);
    } catch (error) {
      setLastfmError(describeInteropError(error));
    } finally {
      setLastfmBusy(null);
    }
  }

  async function toggleImportsPrivacy() {
    if (privacyBusy || !user) return;
    setPrivacyError(null);
    setPrivacyBusy(true);
    try {
      await setImportsPrivate(!importsPrivate);
    } catch (error) {
      setPrivacyError(describeInteropError(error));
    } finally {
      setPrivacyBusy(false);
    }
  }

  return (
    <section aria-labelledby="integrations-heading" className="space-y-4">
      <div className="border-line border-b pb-3">
        <p className="text-magenta font-mono text-[12px] font-bold tracking-[0.24em] uppercase">
          // Data bridges
        </p>
        <h2
          id="integrations-heading"
          className="text-ink font-display text-xl font-bold tracking-[0.05em] uppercase"
        >
          Integrations
        </h2>
        <p className="text-muted mt-1 font-mono text-[13px]">
          Bring your listening history in from the apps and services you already use.
        </p>
      </div>

      <article className="cyber-panel border-line rounded-none border-2 p-5">
        <header className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-ink font-display text-lg font-bold tracking-[0.05em] uppercase">
              ListenBrainz
            </h3>
            <p className="text-muted mt-0.5 text-sm">
              Submit listens from any ListenBrainz-compatible scrobbler.
            </p>
          </div>
          <Link2 aria-hidden="true" className="text-accent mt-1 h-5 w-5 shrink-0" />
        </header>

        <div className="mt-4 space-y-1.5">
          <p className="text-faint text-[12px] font-medium tracking-[0.16em] uppercase">
            Submission endpoint
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <code
              title={endpoint}
              className="border-line bg-page text-ink min-w-0 flex-1 overflow-hidden rounded-none border px-3 py-2 font-mono text-xs text-ellipsis whitespace-nowrap"
            >
              {endpoint}
            </code>
            <button
              type="button"
              onClick={() => void copy(endpoint, "endpoint")}
              className={secondaryButton}
            >
              {copied === "endpoint" ? (
                <Check aria-hidden="true" className="h-4 w-4" />
              ) : (
                <Copy aria-hidden="true" className="h-4 w-4" />
              )}
              {copied === "endpoint" ? "Copied" : "Copy endpoint"}
            </button>
          </div>
          <p className="text-muted text-xs">
            Use this URL and a token below wherever your client asks for ListenBrainz credentials.
          </p>
        </div>

        <form
          onSubmit={(event) => void createToken(event)}
          className="mt-4 flex flex-wrap items-end gap-2"
        >
          <div className="min-w-0 flex-1">
            <label htmlFor="lb-token-label" className="text-muted block text-xs font-medium">
              Token label
            </label>
            <input
              id="lb-token-label"
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              maxLength={60}
              placeholder="e.g. Desktop player"
              className={`mt-1 ${inputClass}`}
            />
          </div>
          <button type="submit" disabled={tokenBusy !== null} className={primaryButton}>
            {tokenBusy === "create" ? "Generating…" : "Generate token"}
          </button>
        </form>

        {tokenError && (
          <p
            role="alert"
            className="border-danger bg-danger-soft text-danger mt-3 rounded-none border px-3.5 py-2.5 font-mono text-xs"
          >
            {tokenError}
          </p>
        )}

        {newToken && (
          <div
            role="region"
            aria-label="New ListenBrainz token"
            className="border-accent bg-accent-soft mt-4 rounded-none border-2 p-3.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="neon-cyan font-mono text-[12px] font-bold tracking-[0.18em] uppercase">
                  New token · copy it now
                </p>
                <p className="text-ink mt-0.5 font-mono text-xs font-bold">
                  {tokenLabel(newToken)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNewToken(null)}
                className="text-muted hover:text-magenta cursor-pointer font-mono text-[12px] font-bold tracking-[0.12em] uppercase transition-colors"
              >
                Dismiss
              </button>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <code className="border-line bg-page text-ink min-w-0 flex-1 rounded-none border px-3 py-2 font-mono text-xs break-all">
                {newToken.token}
              </code>
              <button
                type="button"
                aria-label={copied === "token" ? "Token copied" : "Copy new token"}
                onClick={() => void copy(newToken.token, "token")}
                className={secondaryButton}
              >
                {copied === "token" ? (
                  <Check aria-hidden="true" className="h-4 w-4" />
                ) : (
                  <Copy aria-hidden="true" className="h-4 w-4" />
                )}
              </button>
            </div>
            <p className="text-muted mt-1.5 text-xs">
              This token is shown once. Store it somewhere safe.
            </p>
          </div>
        )}

        <div className="mt-4">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-faint text-[12px] font-medium tracking-[0.16em] uppercase">
              Active tokens
            </h4>
            {tokens.data && tokens.data.items.length > 0 && (
              <span className="text-muted text-[13px] tabular-nums">
                {tokens.data.items.length}/10
              </span>
            )}
          </div>

          {tokens.loading && <p className="text-muted mt-2 text-sm">Loading tokens…</p>}
          {tokens.error && (
            <p role="alert" className="text-danger mt-2 text-sm">
              {describeInteropError(tokens.error)}
            </p>
          )}
          {tokens.data && tokens.data.items.length === 0 && (
            <p className="text-muted mt-2 text-sm">No tokens yet.</p>
          )}
          {tokens.data && tokens.data.items.length > 0 && (
            <ul aria-label="ListenBrainz tokens" className="mt-2 space-y-2">
              {tokens.data.items.map((token) => (
                <li
                  key={token.id}
                  className="border-line bg-page/60 flex items-center gap-3 rounded-none border px-3.5 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-ink truncate font-mono text-xs font-bold">
                      {tokenLabel(token)}
                    </p>
                    <p className="text-muted mt-0.5 truncate font-mono text-[13px]">
                      <code>{token.token_prefix}…</code> · Created{" "}
                      {formatDateTime(token.created_at)} ·{" "}
                      {token.last_used_at
                        ? `Last used ${formatDateTime(token.last_used_at)}`
                        : "Never used"}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Revoke token ${tokenLabel(token)}`}
                    onClick={() => void revokeToken(token)}
                    disabled={tokenBusy !== null}
                    className="text-muted hover:border-danger hover:bg-danger-soft hover:text-danger inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-none border border-transparent transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Trash2 aria-hidden="true" className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </article>

      <article className="cyber-panel border-line rounded-none border-2 p-5">
        <header className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-ink font-display text-lg font-bold tracking-[0.05em] uppercase">
              Last.fm
            </h3>
            <p className="text-muted mt-0.5 text-sm">
              Import your Last.fm scrobbles and keep them in sync.
            </p>
          </div>
          <RefreshCw aria-hidden="true" className="text-accent mt-1 h-5 w-5 shrink-0" />
        </header>

        {lastfm.loading && <p className="text-muted mt-4 text-sm">Loading Last.fm status…</p>}
        {lastfm.error && (
          <p role="alert" className="text-danger mt-4 text-sm">
            {describeInteropError(lastfm.error)}
          </p>
        )}

        {lastfm.data && !lastfm.data.configured && (
          <p className="border-warning bg-warning-soft text-warning mt-4 rounded-none border px-3.5 py-2.5 font-mono text-xs">
            Last.fm import is not configured on this server.
          </p>
        )}

        {lastfm.data && lastfm.data.configured && !connection && (
          <form
            onSubmit={(event) => void connectLastFm(event)}
            className="mt-4 flex flex-wrap items-end gap-2"
          >
            <div className="min-w-0 flex-1">
              <label htmlFor="lastfm-username" className="text-muted block text-xs font-medium">
                Last.fm username
              </label>
              <input
                id="lastfm-username"
                value={lastfmUsername}
                onChange={(event) => setLastfmUsername(event.target.value)}
                autoComplete="off"
                placeholder="your Last.fm username"
                className={`mt-1 ${inputClass}`}
              />
            </div>
            <button
              type="submit"
              disabled={lastfmBusy !== null || !lastfmUsername.trim()}
              className={primaryButton}
            >
              {lastfmBusy === "connect" ? "Connecting…" : "Connect Last.fm"}
            </button>
          </form>
        )}

        {connection && lastfm.data && (
          <div className="mt-4 space-y-3">
            <div className="border-line bg-page/60 rounded-none border p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-faint font-mono text-[12px] font-bold tracking-[0.18em] uppercase">
                    Connected as
                  </p>
                  <p className="text-ink font-display mt-0.5 truncate text-lg font-bold uppercase">
                    @{connection.lastfm_username}
                  </p>
                  <p className="text-muted mt-1 font-mono text-[13px]">
                    <span className="tabular-nums">{lastfm.data.imported_scrobbles}</span>{" "}
                    {lastfm.data.imported_scrobbles === 1 ? "scrobble" : "scrobbles"} imported ·{" "}
                    {connection.last_synced_at
                      ? `Last synced ${formatDateTime(connection.last_synced_at)}`
                      : "Not synced yet"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void disconnectLastFm()}
                  disabled={lastfmBusy !== null}
                  className={secondaryButton}
                >
                  {lastfmBusy === "disconnect" ? "Disconnecting…" : "Disconnect Last.fm"}
                </button>
              </div>

              {lastfm.data.configured && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void importLastFm(null)}
                    disabled={lastfmBusy !== null}
                    className={primaryButton}
                  >
                    {lastfmBusy === "import-recent" ? "Importing…" : "Import recent"}
                  </button>
                  {nextBefore && (
                    <button
                      type="button"
                      onClick={() => void importLastFm(nextBefore)}
                      disabled={lastfmBusy !== null}
                      className={secondaryButton}
                    >
                      {lastfmBusy === "import-older" ? "Importing…" : "Import older"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void syncLastFm()}
                    disabled={lastfmBusy !== null}
                    className={secondaryButton}
                  >
                    <RefreshCw
                      aria-hidden="true"
                      className={`h-4 w-4 ${lastfmBusy === "sync" ? "animate-spin" : ""}`}
                    />
                    {lastfmBusy === "sync" ? "Syncing…" : "Sync now"}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {lastfmError && (
          <p
            role="alert"
            className="border-danger bg-danger-soft text-danger mt-3 rounded-none border px-3.5 py-2.5 font-mono text-xs"
          >
            {lastfmError}
          </p>
        )}
        {lastfmSummary && (
          <p
            role="status"
            className="border-accent/60 bg-accent-soft text-ink-2 mt-3 rounded-none border px-3.5 py-2.5 font-mono text-xs"
          >
            {importSummaryText(lastfmSummary)}
          </p>
        )}

        <div className="border-line bg-page/60 mt-4 flex items-start justify-between gap-4 rounded-none border p-4">
          <div>
            <p id="imports-private-label" className="text-ink font-mono text-xs font-bold">
              Keep imported listens private
            </p>
            <p className="text-muted mt-0.5 font-mono text-[13px]">
              Imported listens and now-playing stay hidden from other listeners. App scrobbles
              follow your profile visibility.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={importsPrivate}
            aria-labelledby="imports-private-label"
            onClick={() => void toggleImportsPrivacy()}
            disabled={!user || privacyBusy}
            className={`focus-visible:ring-accent/60 relative mt-0.5 h-6 w-11 shrink-0 cursor-pointer rounded-none border transition-colors focus:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50 ${
              importsPrivate ? "border-accent bg-accent-soft" : "border-line bg-subtle"
            }`}
          >
            <span
              aria-hidden="true"
              className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-none shadow-sm transition-transform ${
                importsPrivate
                  ? "bg-accent translate-x-5 shadow-[0_0_10px_rgba(0,240,255,0.7)]"
                  : "bg-muted translate-x-0"
              }`}
            />
          </button>
        </div>
        {privacyError && (
          <p role="alert" className="text-danger mt-3 text-sm">
            {privacyError}
          </p>
        )}
      </article>
    </section>
  );
}
