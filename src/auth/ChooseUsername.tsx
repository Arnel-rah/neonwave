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
    <main className="app-canvas text-ink relative isolate flex h-screen w-screen items-center justify-center overflow-hidden p-6 font-sans">
      <form
        onSubmit={handleSubmit}
        className="cyber-panel cyber-frame border-line relative z-10 w-full max-w-sm space-y-5 overflow-hidden border-2 p-6 shadow-[0_0_40px_rgba(0,240,255,0.08)] sm:p-7"
      >
        <header className="space-y-1.5 text-center">
          <p className="neon-magenta font-mono text-[10px] font-bold tracking-[0.34em] uppercase">
            // Retro cyber radio
          </p>
          <p className="chromatic-text text-ink font-display text-3xl font-black tracking-[0.08em] uppercase">
            Auralis
          </p>
          <h1 className="text-ink font-mono text-xs font-bold tracking-[0.18em] uppercase">
            Choose your username
          </h1>
          <p className="text-muted font-mono text-[10px] leading-relaxed">
            It will appear on your public profile. 3 to 30 characters: lowercase letters, numbers,
            "_" and "-".
          </p>
        </header>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label
              htmlFor="username"
              className="text-ink-2 font-mono text-[10px] font-bold tracking-[0.16em] uppercase"
            >
              Username
            </label>
            <span
              className={`font-mono text-[10px] tabular-nums transition-colors ${
                valid ? "text-accent" : "text-faint"
              }`}
            >
              {username.length}/30
            </span>
          </div>

          <div
            className={`bg-page focus-within:border-accent flex items-center rounded-none border px-3 py-2.5 transition-colors focus-within:shadow-[0_0_16px_rgba(0,240,255,0.12)] ${
              valid ? "border-accent shadow-[0_0_16px_rgba(0,240,255,0.2)]" : "border-line"
            }`}
          >
            <span className="text-magenta mr-1.5 font-mono text-sm select-none">@</span>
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
              className="text-ink placeholder:text-faint w-full bg-transparent font-mono text-sm outline-none"
            />
          </div>

          <p className="text-muted truncate font-mono text-[10px]">
            profile:{" "}
            <span className={valid ? "text-accent font-bold" : "text-ink-2"}>
              /u/{username || "your_username"}
            </span>
          </p>

          {username.length > 0 && !valid && (
            <p className="text-warning font-mono text-[10px]">
              Invalid format ([a-z0-9_-], 3-30 chars).
            </p>
          )}
        </div>

        {error && (
          <p
            role="alert"
            className="border-danger bg-danger-soft text-danger rounded-none border px-3 py-2 font-mono text-[11px]"
          >
            {error}
          </p>
        )}

        {expired ? (
          <div role="alert" className="space-y-3">
            <p className="text-warning font-mono text-[11px]">Your signup session has expired.</p>
            <a
              href="/login"
              className="bg-accent hover:bg-accent-hover border-accent block w-full rounded-none border px-3.5 py-2.5 text-center font-mono text-xs font-bold tracking-[0.14em] text-[#041116] uppercase transition-colors"
            >
              Sign in again
            </a>
          </div>
        ) : (
          <button
            type="submit"
            disabled={!valid || submitting}
            className="cyber-cut bg-accent hover:bg-accent-hover focus-visible:outline-accent border-accent w-full cursor-pointer rounded-none border px-4 py-2.5 font-mono text-xs font-bold tracking-[0.14em] text-[#041116] uppercase shadow-[0_0_22px_rgba(0,240,255,0.3)] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
          >
            {submitting ? "Creating account…" : "Create my account"}
          </button>
        )}
      </form>
    </main>
  );
}
