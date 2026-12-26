import { useEffect, useState, type FormEvent } from "react";

import { ApiError } from "../lib/api";
import { clearSignupToken } from "../lib/session";
import { useAuth } from "./AuthContext";

const USERNAME_RE = /^[a-z0-9_-]{3,30}$/;

export function ChooseUsername() {
  const { status, signup } = useAuth();
  const [username, setUsername] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [expired, setExpired] = useState(false);

  const valid = USERNAME_RE.test(username);

  useEffect(() => {
    if (status === "authenticated") window.location.replace("/");
  }, [status]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!valid || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await signup(username);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        clearSignupToken();
        setExpired(true);
      } else if (caught instanceof ApiError) {
        setError(caught.message);
      } else {
        setError("Unable to reach the server. Please try again shortly.");
      }
      setSubmitting(false);
    }
  }

  return (
    <main className="bg-page text-ink flex h-screen w-screen items-center justify-center overflow-hidden p-6 font-sans">
      <form
        onSubmit={handleSubmit}
        className="border-line bg-surface w-full max-w-sm space-y-5 rounded-xl border p-6 sm:p-7"
      >
        <header className="space-y-1.5 text-center">
          <p className="text-ink text-3xl font-bold tracking-tight">Auralis</p>
          <h1 className="text-ink text-base font-semibold">Choose your username</h1>
          <p className="text-muted text-xs leading-relaxed">
            It will appear on your public profile. 3 to 30 characters: lowercase letters, numbers,
            "_" and "-".
          </p>
        </header>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="username" className="text-ink-2 text-xs font-medium">
              Username
            </label>
            <span
              className={`font-mono text-[11px] tabular-nums transition-colors ${
                valid ? "text-accent" : "text-faint"
              }`}
            >
              {username.length}/30
            </span>
          </div>

          <div
            className={`bg-page focus-within:border-accent focus-within:bg-surface flex items-center rounded-lg border px-3 py-2.5 transition-colors ${
              valid ? "border-accent/50" : "border-line"
            }`}
          >
            <span className="text-muted mr-1.5 text-sm select-none">@</span>
            <input
              id="username"
              name="username"
              value={username}
              onChange={(event) => setUsername(event.target.value.toLowerCase())}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={30}
              placeholder="your_username"
              aria-invalid={username.length > 0 && !valid}
              className="text-ink placeholder:text-faint w-full bg-transparent text-sm outline-none"
            />
          </div>

          <p className="text-muted truncate text-xs">
            profile:{" "}
            <span className={valid ? "text-accent font-medium" : "text-ink-2"}>
              /u/{username || "your_username"}
            </span>
          </p>

          {username.length > 0 && !valid && (
            <p className="text-warning text-xs">Invalid format ([a-z0-9_-], 3-30 chars).</p>
          )}
        </div>

        {error && (
          <p
            role="alert"
            className="border-danger/20 bg-danger-soft text-danger rounded-lg border px-3 py-2 text-xs"
          >
            {error}
          </p>
        )}

        {expired ? (
          <div role="alert" className="space-y-3 text-sm">
            <p className="text-warning text-xs">Your signup session has expired.</p>
            <a
              href="/login"
              className="bg-accent hover:bg-accent-hover block w-full rounded-lg px-3.5 py-2.5 text-center text-xs font-semibold text-white transition-colors"
            >
              Sign in again
            </a>
          </div>
        ) : (
          <button
            type="submit"
            disabled={!valid || submitting}
            className="bg-accent hover:bg-accent-hover focus-visible:outline-accent w-full cursor-pointer rounded-lg px-4 py-2.5 text-xs font-semibold text-white transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {submitting ? "Creating account…" : "Create my account"}
          </button>
        )}
      </form>
    </main>
  );
}
