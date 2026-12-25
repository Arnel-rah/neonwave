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
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-5 w-5">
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
  const [mounted, setMounted] = useState(false);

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
    const frame = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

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
    <main className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-[#0c0b12] px-5 py-10 font-sans text-slate-100">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute top-1/2 left-1/2 h-[32rem] w-[32rem] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-30 blur-[110px] motion-safe:animate-[pulse_7s_ease-in-out_infinite]"
          style={{
            background:
              "radial-gradient(circle at 25% 25%, rgba(56,189,248,0.58), transparent 58%), radial-gradient(circle at 78% 76%, rgba(232,121,249,0.54), transparent 58%)",
          }}
        />
      </div>

      <div
        className={`relative w-full max-w-[420px] space-y-7 transition-all duration-500 ease-out motion-reduce:transition-none ${
          mounted ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
        }`}
      >
        <header className="space-y-2.5 text-center">
          <p className="font-mono text-xs font-semibold tracking-[0.28em] text-[#38bdf8] uppercase drop-shadow-[0_0_12px_rgba(56,189,248,0.45)]">
            Auralis
          </p>
          <h1 className="text-4xl font-bold tracking-tight text-white transition-all duration-300">
            {mode === "login" ? "Welcome back" : "Create account"}
          </h1>
          <p className="text-base text-slate-400 transition-opacity duration-300">
            {mode === "login"
              ? "Sign in to pick up where you left off."
              : "Start tracking your listening in seconds."}
          </p>
        </header>

        <form
          onSubmit={handleSubmit}
          className="relative space-y-5 overflow-hidden rounded-3xl bg-[#161324]/90 p-7 shadow-[0_24px_56px_-18px_rgba(5,4,12,0.95),inset_0_1px_rgba(255,255,255,0.06)] ring-1 ring-[#38bdf8]/20 backdrop-blur-md transition-shadow duration-300 focus-within:ring-[#e879f9]/45"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-[#38bdf8]/75 via-[#e879f9]/75 to-transparent"
          />

          <div
            role="tablist"
            aria-label="Authentication mode"
            className="relative grid grid-cols-2 rounded-full bg-[#0c0b12]/90 p-1 ring-1 ring-white/[0.07]"
          >
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute top-1 bottom-1 w-[calc(50%-0.25rem)] rounded-full bg-gradient-to-r from-[#38bdf8]/25 to-[#e879f9]/25 shadow-[0_0_16px_rgba(56,189,248,0.22)] ring-1 ring-[#38bdf8]/45 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                mode === "login" ? "translate-x-1" : "translate-x-[calc(100%+0.25rem)]"
              }`}
            />
            {(["login", "register"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={mode === tab}
                onClick={() => switchMode(tab)}
                className={`relative z-10 cursor-pointer rounded-full px-3 py-2 text-sm font-semibold transition-colors duration-200 ${
                  mode === tab ? "text-cyan-200" : "text-slate-400 hover:text-white"
                }`}
              >
                {tab === "login" ? "Sign in" : "Register"}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            <div
              className={`grid transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                mode === "register"
                  ? "grid-rows-[1fr] opacity-100"
                  : "pointer-events-none grid-rows-[0fr] opacity-0"
              }`}
              aria-hidden={mode !== "register"}
            >
              <div className="overflow-hidden">
                <div className="space-y-2 pb-1">
                  <div className="flex items-center justify-between">
                    <label htmlFor="auth-username" className="text-sm font-medium text-slate-300">
                      Username
                    </label>
                    <span
                      className={`font-mono text-xs tabular-nums transition-colors duration-200 ${
                        usernameValid ? "text-[#38bdf8]" : "text-slate-500"
                      }`}
                    >
                      {username.length}/30
                    </span>
                  </div>
                  <div className="flex items-center rounded-xl bg-[#0c0b12]/85 px-4 py-3 ring-1 ring-white/[0.08] transition-all duration-200 focus-within:bg-[#0c0b12] focus-within:ring-[#38bdf8]/70">
                    <span className="mr-1.5 font-mono text-base text-[#e879f9] select-none">@</span>
                    <input
                      id="auth-username"
                      name="username"
                      tabIndex={mode === "register" ? 0 : -1}
                      value={username}
                      onChange={(event) => setUsername(event.target.value.toLowerCase())}
                      autoComplete="username"
                      autoCapitalize="none"
                      spellCheck={false}
                      maxLength={30}
                      placeholder="your_username"
                      aria-invalid={username.length > 0 && !usernameValid}
                      className="w-full bg-transparent font-mono text-base text-white outline-none placeholder:text-slate-600"
                    />
                  </div>
                  {username.length > 0 && !usernameValid && (
                    <p className="text-xs text-amber-300 transition-opacity duration-200">
                      Use 3-30 lowercase letters, numbers, _ or -.
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="auth-email" className="block text-sm font-medium text-slate-300">
                Email
              </label>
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
                className="w-full rounded-xl bg-[#0c0b12]/85 px-4 py-3 font-mono text-base text-white ring-1 ring-white/[0.08] transition-all duration-200 outline-none placeholder:text-slate-600 focus:bg-[#0c0b12] focus:ring-[#38bdf8]/70"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="auth-password" className="text-sm font-medium text-slate-300">
                  Password
                </label>
                {mode === "register" && (
                  <span className="font-mono text-xs text-slate-500 transition-opacity duration-200">
                    8+ chars
                  </span>
                )}
              </div>
              <input
                id="auth-password"
                name="password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                placeholder={mode === "login" ? "Your password" : "Create a password"}
                aria-invalid={password.length > 0 && !passwordValid}
                className="w-full rounded-xl bg-[#0c0b12]/85 px-4 py-3 font-mono text-base text-white ring-1 ring-white/[0.08] transition-all duration-200 outline-none placeholder:text-slate-600 focus:bg-[#0c0b12] focus:ring-[#e879f9]/70"
              />
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl bg-rose-500/10 px-4 py-3 text-sm text-rose-300 ring-1 ring-rose-400/25 transition-all duration-200"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={!canSubmit}
            className="w-full cursor-pointer rounded-full border border-[#f5d0fe]/45 bg-gradient-to-r from-[#38bdf8] via-[#d946ef] to-[#e879f9] px-4 py-3 text-base font-semibold text-white shadow-[0_10px_28px_-8px_rgba(217,70,239,0.55)] transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[0_14px_32px_-8px_rgba(56,189,248,0.45)] hover:brightness-105 active:translate-y-0 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 disabled:hover:shadow-none"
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
            <span className="h-px flex-1 bg-white/[0.08]" />
            <span className="font-mono text-xs tracking-widest text-slate-500 uppercase">or</span>
            <span className="h-px flex-1 bg-white/[0.08]" />
          </div>

          <a
            href={loginUrl}
            className="group flex w-full items-center justify-center gap-2.5 rounded-full bg-white/[0.05] px-4 py-3 text-base font-medium text-slate-100 ring-1 ring-white/10 transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/[0.1] hover:text-[#38bdf8] hover:ring-[#38bdf8]/40 active:translate-y-0 active:scale-[0.98]"
          >
            <GitHubIcon />
            Continue with GitHub
          </a>
        </form>

        <p className="text-center text-sm text-slate-500">
          <a href="/" className="transition-colors duration-200 hover:text-[#38bdf8]">
            Back to player
          </a>
        </p>
      </div>
    </main>
  );
}
