import { useEffect, useState, type FormEvent } from "react";

import { ApiError, loginUrl } from "../lib/api";
import { useAuth } from "./AuthContext";

type Mode = "login" | "register";

const USERNAME_RE = /^[a-z0-9_-]{3,30}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-4 w-4">
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

export function AuthPage({ initialMode = "login" }: { initialMode?: Mode }) {
  const { status, login, register } = useAuth();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const usernameValid = USERNAME_RE.test(username);
  const emailValid = EMAIL_RE.test(email.trim());
  const passwordLength = Array.from(password).length;
  const passwordValid =
    mode === "register"
      ? passwordLength >= MIN_PASSWORD_LENGTH && passwordLength <= MAX_PASSWORD_LENGTH
      : passwordLength > 0 && passwordLength <= MAX_PASSWORD_LENGTH;
  const canSubmit =
    emailValid && passwordValid && (mode === "login" || usernameValid) && !submitting;

  useEffect(() => {
    if (status === "authenticated") window.location.replace("/");
  }, [status]);

  function switchMode(next: Mode) {
    if (next === mode) return;
    setMode(next);
    setError(null);
    setPassword("");
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    if (!emailValid) {
      setError("Enter a valid email address.");
      return;
    }
    if (mode === "register" && !usernameValid) {
      setError("Invalid username (lowercase letters, numbers, _ and -, 3-30 characters).");
      return;
    }
    if (!passwordValid) {
      setError(
        mode === "register"
          ? "Password must be between 8 and 128 characters."
          : "Enter your password (up to 128 characters).",
      );
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      if (mode === "register") {
        await register(username, email.trim(), password);
      } else {
        await login(email.trim(), password);
      }
    } catch (caught) {
      if (caught instanceof ApiError) {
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
        className="pointer-events-none absolute h-96 w-96 rounded-full opacity-25 blur-3xl"
        style={{
          background:
            "radial-gradient(circle at 25% 25%, rgba(56,189,248,0.48), transparent 60%), radial-gradient(circle at 80% 80%, rgba(232,121,249,0.42), transparent 60%)",
        }}
      />

      <form
        onSubmit={handleSubmit}
        className="relative w-full max-w-sm space-y-5 overflow-hidden rounded-2xl bg-[#1c192b]/95 p-6 shadow-[0_24px_48px_-16px_rgba(7,6,14,0.92),inset_0_1px_rgba(255,255,255,0.06)]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-[#38bdf8]/60 via-[#e879f9]/60 to-transparent"
        />

        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-2.5 left-2.5 h-3 w-3 rounded-tl-xs border-t-2 border-l-2 border-[#38bdf8]/75"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-2.5 bottom-2.5 h-3 w-3 rounded-br-xs border-r-2 border-b-2 border-[#e879f9]/75"
        />

        <header className="space-y-1.5">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[10px] tracking-[0.2em] text-[#38bdf8]/90 uppercase">
              // AUTH // ACCESS
            </p>
            <span className="font-mono text-[10px] tracking-widest text-[#e879f9]/80 uppercase">
              AURALIS
            </span>
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-100">
            {mode === "login" ? "Welcome back" : "Create your account"}
          </h1>
          <p className="text-xs leading-relaxed text-slate-400">
            {mode === "login"
              ? "Sign in with your email and password, or continue with GitHub."
              : "Register with your email, or continue with GitHub to pick a username."}
          </p>
        </header>

        <div
          role="tablist"
          aria-label="Authentication mode"
          className="grid grid-cols-2 gap-1 rounded-xl bg-[#12101c]/90 p-1"
        >
          {(["login", "register"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={mode === tab}
              onClick={() => switchMode(tab)}
              className={`cursor-pointer rounded-lg px-3 py-2 text-xs font-semibold transition ${
                mode === tab
                  ? "bg-[#26223b] text-[#38bdf8] shadow-[inset_0_1px_rgba(255,255,255,0.06)]"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {tab === "login" ? "Sign in" : "Create account"}
            </button>
          ))}
        </div>

        <div className="space-y-4">
          {mode === "register" && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="auth-username" className="text-xs font-medium text-slate-300">
                  Username
                </label>
                <span
                  className={`font-mono text-[11px] tabular-nums transition-colors ${
                    usernameValid ? "text-[#38bdf8]" : "text-slate-500"
                  }`}
                >
                  {username.length}/30
                </span>
              </div>
              <div
                className={`flex items-center rounded-xl bg-[#12101c]/90 px-3 py-2.5 shadow-[inset_0_1px_rgba(255,255,255,0.04)] transition focus-within:ring-2 focus-within:ring-[#38bdf8]/75 ${
                  usernameValid ? "shadow-[inset_2px_0_0_#38bdf8]" : ""
                }`}
              >
                <span className="mr-1.5 font-mono text-sm text-[#e879f9]/90 select-none">@</span>
                <input
                  id="auth-username"
                  name="username"
                  value={username}
                  onChange={(event) => setUsername(event.target.value.toLowerCase())}
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={30}
                  placeholder="your_username"
                  aria-invalid={username.length > 0 && !usernameValid}
                  className="w-full bg-transparent font-mono text-sm text-slate-100 outline-none placeholder:text-slate-600"
                />
              </div>
              {username.length > 0 && !usernameValid && (
                <p className="font-mono text-[11px] text-amber-300/90">
                  Invalid format ([a-z0-9_-], 3-30 chars).
                </p>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="auth-email" className="block text-xs font-medium text-slate-300">
              Email
            </label>
            <div
              className={`rounded-xl bg-[#12101c]/90 px-3 py-2.5 shadow-[inset_0_1px_rgba(255,255,255,0.04)] transition focus-within:ring-2 focus-within:ring-[#38bdf8]/75 ${
                emailValid ? "shadow-[inset_2px_0_0_#38bdf8]" : ""
              }`}
            >
              <input
                id="auth-email"
                name="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="you@example.com"
                aria-invalid={email.length > 0 && !emailValid}
                className="w-full bg-transparent font-mono text-sm text-slate-100 outline-none placeholder:text-slate-600"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="auth-password" className="text-xs font-medium text-slate-300">
                Password
              </label>
              {mode === "register" && (
                <span className="font-mono text-[11px] text-slate-500">8-128 chars</span>
              )}
            </div>
            <div
              className={`rounded-xl bg-[#12101c]/90 px-3 py-2.5 shadow-[inset_0_1px_rgba(255,255,255,0.04)] transition focus-within:ring-2 focus-within:ring-[#38bdf8]/75 ${
                passwordValid ? "shadow-[inset_2px_0_0_#38bdf8]" : ""
              }`}
            >
              <input
                id="auth-password"
                name="password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                placeholder={mode === "login" ? "Your password" : "At least 8 characters"}
                aria-invalid={password.length > 0 && !passwordValid}
                className="w-full bg-transparent font-mono text-sm text-slate-100 outline-none placeholder:text-slate-600"
              />
            </div>
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-300 shadow-[inset_2px_0_0_#fb7185]"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={!canSubmit}
          className="w-full cursor-pointer rounded-xl border border-[#f5d0fe]/60 bg-linear-to-br from-[#e879f9] via-[#d946ef] to-[#a21caf] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_7px_22px_rgba(217,70,239,0.28),inset_0_1px_rgba(255,255,255,0.32)] transition duration-150 hover:-translate-y-px hover:shadow-[0_9px_26px_rgba(217,70,239,0.36)] hover:brightness-[1.04] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
        >
          {submitting
            ? mode === "login"
              ? "Signing in…"
              : "Creating account…"
            : mode === "login"
              ? "Sign in"
              : "Create account"}
        </button>

        <div className="flex items-center gap-3" aria-hidden="true">
          <span className="h-px flex-1 bg-white/10" />
          <span className="font-mono text-[10px] tracking-widest text-slate-500 uppercase">or</span>
          <span className="h-px flex-1 bg-white/10" />
        </div>

        <a
          href={loginUrl}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#26223b] px-3.5 py-2.5 text-xs font-semibold text-slate-200 shadow-[inset_0_1px_rgba(255,255,255,0.06)] transition hover:bg-[#2f2a48] hover:text-[#38bdf8]"
        >
          <GitHubIcon />
          Continue with GitHub
        </a>

        <p className="text-center text-xs text-slate-500">
          <a href="/" className="transition-colors hover:text-slate-300">
            Back to player
          </a>
        </p>
      </form>
    </main>
  );
}
