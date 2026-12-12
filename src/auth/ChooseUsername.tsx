import { useEffect, useState, type FormEvent } from "react";

import { ApiError, loginUrl } from "../lib/api";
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
    <main className="relative flex h-screen w-screen items-center justify-center overflow-hidden bg-[#12101c] p-6 font-sans text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-80 w-80 rounded-full opacity-25 blur-3xl"
        style={{
          background:
            "radial-gradient(circle at 25% 25%, rgba(56,189,248,0.45), transparent 60%), radial-gradient(circle at 80% 80%, rgba(232,121,249,0.4), transparent 60%)",
        }}
      />

      <form
        onSubmit={handleSubmit}
        className="relative w-full max-w-sm space-y-5 rounded-2xl bg-[#1c192b]/90 p-6 shadow-[0_24px_48px_-16px_rgba(7,6,14,0.9),inset_0_1px_rgba(255,255,255,0.06)]"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-2.5 left-2.5 h-3 w-3 rounded-tl-xs border-t-2 border-l-2 border-[#38bdf8]/70"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-2.5 bottom-2.5 h-3 w-3 rounded-br-xs border-r-2 border-b-2 border-[#e879f9]/70"
        />

        <header className="space-y-1.5">
          <p className="font-mono text-[10px] tracking-[0.2em] text-[#38bdf8]/85 uppercase">
            // AUTH // HANDLE
          </p>
          <h1 className="text-xl font-bold tracking-tight text-slate-100">Choose your username</h1>
          <p className="text-xs leading-relaxed text-slate-400">
            It will appear on your public profile. 3 to 30 characters: lowercase letters, numbers,
            "_" and "-".
          </p>
        </header>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="username" className="text-xs font-medium text-slate-300">
              Username
            </label>
            <span className="font-mono text-[11px] text-slate-500 tabular-nums">
              {username.length}/30
            </span>
          </div>

          <div className="flex items-center rounded-xl bg-[#12101c]/85 px-3 py-2 shadow-[inset_0_1px_rgba(255,255,255,0.04)] transition focus-within:ring-2 focus-within:ring-[#38bdf8]/70">
            <span className="mr-1.5 font-mono text-sm text-[#e879f9]/85 select-none">@</span>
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
              className="w-full bg-transparent font-mono text-sm text-slate-100 outline-none placeholder:text-slate-600"
            />
          </div>

          {username.length > 0 && !valid && (
            <p className="font-mono text-xs text-amber-300/90">
              Invalid format ([a-z0-9_-], 3-30 chars).
            </p>
          )}
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-300 shadow-[inset_2px_0_0_#fb7185]"
          >
            {error}
          </p>
        )}

        {expired ? (
          <div role="alert" className="space-y-3 text-sm">
            <p className="text-xs text-amber-300/90">Your signup session has expired.</p>
            <a
              href={loginUrl}
              className="block w-full rounded-xl bg-[#26223b] px-3.5 py-2.5 text-center text-xs font-semibold text-[#38bdf8] shadow-[inset_0_1px_rgba(255,255,255,0.06)] transition hover:bg-[#2f2a48]"
            >
              Sign in again with GitHub
            </a>
          </div>
        ) : (
          <button
            type="submit"
            disabled={!valid || submitting}
            className="w-full cursor-pointer rounded-xl border border-[#f5d0fe]/60 bg-linear-to-br from-[#e879f9] via-[#d946ef] to-[#a21caf] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_7px_22px_rgba(217,70,239,0.28),inset_0_1px_rgba(255,255,255,0.32)] transition duration-150 hover:-translate-y-px hover:shadow-[0_9px_26px_rgba(217,70,239,0.36)] hover:brightness-[1.04] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
          >
            {submitting ? "Creating account…" : "Create my account"}
          </button>
        )}
      </form>
    </main>
  );
}
