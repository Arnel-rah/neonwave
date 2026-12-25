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
  "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#26223b] px-3.5 py-2 text-sm font-semibold text-slate-200 shadow-[inset_0_1px_rgba(255,255,255,0.06)] transition-colors hover:bg-[#2f2a48] disabled:cursor-not-allowed disabled:opacity-50";

const primaryButton =
  "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#38bdf8] px-3.5 py-2 text-sm font-semibold text-[#07131f] shadow-[0_0_14px_rgba(56,189,248,0.25)] transition-colors hover:bg-[#5cc8fa] disabled:cursor-not-allowed disabled:opacity-50";

const inputClass =
  "w-full rounded-xl bg-[#12101c] px-3 py-2 text-sm text-slate-100 ring-1 ring-white/10 transition outline-none placeholder:text-slate-600 focus:ring-[#38bdf8]/70";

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
      <div>
        <h2 id="integrations-heading" className="text-xl font-bold tracking-tight text-slate-100">
          Integrations
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Bring your listening history in from the apps and services you already use.
        </p>
      </div>

      <article className="rounded-2xl bg-[#1c192b]/75 p-5 shadow-[inset_0_1px_rgba(255,255,255,0.04)]">
        <header className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold tracking-tight text-slate-100">ListenBrainz</h3>
            <p className="mt-0.5 text-sm text-slate-400">
              Submit listens from any ListenBrainz-compatible scrobbler.
            </p>
          </div>
          <Link2 aria-hidden="true" className="mt-1 h-5 w-5 shrink-0 text-[#38bdf8]" />
        </header>

        <div className="mt-4 space-y-1.5">
          <p className="font-mono text-[10px] tracking-[0.16em] text-slate-500 uppercase">
            Submission endpoint
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <code
              title={endpoint}
              className="min-w-0 flex-1 overflow-hidden rounded-xl bg-[#12101c] px-3 py-2 font-mono text-xs text-ellipsis whitespace-nowrap text-[#38bdf8]"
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
          <p className="text-xs text-slate-500">
            Use this URL and a token below wherever your client asks for ListenBrainz credentials.
          </p>
        </div>

        <form
          onSubmit={(event) => void createToken(event)}
          className="mt-4 flex flex-wrap items-end gap-2"
        >
          <div className="min-w-0 flex-1">
            <label htmlFor="lb-token-label" className="block text-xs font-medium text-slate-400">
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
            className="mt-3 rounded-xl bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-300 shadow-[inset_2px_0_0_#fb7185]"
          >
            {tokenError}
          </p>
        )}

        {newToken && (
          <div
            role="region"
            aria-label="New ListenBrainz token"
            className="mt-4 rounded-xl border border-[#e879f9]/25 bg-[#e879f9]/[0.06] p-3.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono text-[10px] tracking-[0.16em] text-[#e879f9] uppercase">
                  New token · copy it now
                </p>
                <p className="mt-0.5 text-sm font-semibold text-slate-100">
                  {tokenLabel(newToken)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNewToken(null)}
                className="cursor-pointer text-xs font-medium text-slate-400 transition-colors hover:text-slate-100"
              >
                Dismiss
              </button>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <code className="min-w-0 flex-1 rounded-lg bg-[#12101c] px-3 py-2 font-mono text-xs break-all text-[#e879f9]">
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
            <p className="mt-1.5 text-xs text-slate-400">
              This token is shown once. Store it somewhere safe.
            </p>
          </div>
        )}

        <div className="mt-4">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-mono text-[10px] tracking-[0.16em] text-slate-500 uppercase">
              Active tokens
            </h4>
            {tokens.data && tokens.data.items.length > 0 && (
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                {tokens.data.items.length}/10
              </span>
            )}
          </div>

          {tokens.loading && <p className="mt-2 text-sm text-slate-500">Loading tokens…</p>}
          {tokens.error && (
            <p role="alert" className="mt-2 text-sm text-rose-300">
              {describeInteropError(tokens.error)}
            </p>
          )}
          {tokens.data && tokens.data.items.length === 0 && (
            <p className="mt-2 text-sm text-slate-500">No tokens yet.</p>
          )}
          {tokens.data && tokens.data.items.length > 0 && (
            <ul aria-label="ListenBrainz tokens" className="mt-2 space-y-2">
              {tokens.data.items.map((token) => (
                <li
                  key={token.id}
                  className="flex items-center gap-3 rounded-xl bg-[#12101c]/70 px-3.5 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-100">
                      {tokenLabel(token)}
                    </p>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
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
                    className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-rose-500/10 hover:text-rose-300 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Trash2 aria-hidden="true" className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </article>

      <article className="rounded-2xl bg-[#1c192b]/75 p-5 shadow-[inset_0_1px_rgba(255,255,255,0.04)]">
        <header className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold tracking-tight text-slate-100">Last.fm</h3>
            <p className="mt-0.5 text-sm text-slate-400">
              Import your Last.fm scrobbles and keep them in sync.
            </p>
          </div>
          <RefreshCw aria-hidden="true" className="mt-1 h-5 w-5 shrink-0 text-[#e879f9]" />
        </header>

        {lastfm.loading && <p className="mt-4 text-sm text-slate-500">Loading Last.fm status…</p>}
        {lastfm.error && (
          <p role="alert" className="mt-4 text-sm text-rose-300">
            {describeInteropError(lastfm.error)}
          </p>
        )}

        {lastfm.data && !lastfm.data.configured && (
          <p className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-3.5 py-2.5 text-sm text-amber-200">
            Last.fm import is not configured on this server.
          </p>
        )}

        {lastfm.data && lastfm.data.configured && !connection && (
          <form
            onSubmit={(event) => void connectLastFm(event)}
            className="mt-4 flex flex-wrap items-end gap-2"
          >
            <div className="min-w-0 flex-1">
              <label htmlFor="lastfm-username" className="block text-xs font-medium text-slate-400">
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
            <div className="rounded-xl bg-[#12101c]/70 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] tracking-[0.16em] text-slate-500 uppercase">
                    Connected as
                  </p>
                  <p className="mt-0.5 truncate text-lg font-semibold text-slate-100">
                    @{connection.lastfm_username}
                  </p>
                  <p className="mt-1 text-sm text-slate-400">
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
            className="mt-3 rounded-xl bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-300 shadow-[inset_2px_0_0_#fb7185]"
          >
            {lastfmError}
          </p>
        )}
        {lastfmSummary && (
          <p
            role="status"
            className="mt-3 rounded-xl bg-[#12101c]/70 px-3.5 py-2.5 font-mono text-xs text-slate-300"
          >
            {importSummaryText(lastfmSummary)}
          </p>
        )}

        <div className="mt-4 flex items-start justify-between gap-4 rounded-xl bg-[#12101c]/60 p-4">
          <div>
            <p id="imports-private-label" className="text-sm font-semibold text-slate-100">
              Keep imported listens private
            </p>
            <p className="mt-0.5 text-xs text-slate-400">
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
            className={`relative mt-0.5 h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]/70 disabled:cursor-not-allowed disabled:opacity-50 ${
              importsPrivate ? "bg-[#38bdf8]" : "bg-white/10"
            }`}
          >
            <span
              aria-hidden="true"
              className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-[#12101c] shadow transition-transform ${
                importsPrivate ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>
        {privacyError && (
          <p role="alert" className="mt-3 text-sm text-rose-300">
            {privacyError}
          </p>
        )}
      </article>
    </section>
  );
}
