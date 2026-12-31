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
  const { status, login, register, resendVerification } = useAuth();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [verificationEmail, setVerificationEmail] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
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
    setNotice(null);
    setUnverifiedEmail(null);
    setPassword("");
  }

  async function resendFor(address: string) {
    if (resending) return;
    setResending(true);
    setError(null);
    setNotice(null);
    try {
      await resendVerification(address);
      setNotice("Verification email sent. Check your inbox.");
    } catch (caught) {
      if (caught instanceof ApiError) {
        setError(caught.message);
      } else {
        setError("Unable to reach the server. Please try again shortly.");
      }
    } finally {
      setResending(false);
    }
  }

  function backToLogin() {
    setVerificationEmail(null);
    setMode("login");
    setError(null);
    setNotice(null);
    setUnverifiedEmail(null);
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
    setNotice(null);
    setUnverifiedEmail(null);
    try {
      if (mode === "register") {
        const result = await register(username, email.trim(), password);
        if (result === "verification_required") {
          setVerificationEmail(email.trim());
          setPassword("");
          setSubmitting(false);
          return;
        }
      } else {
        await login(email.trim(), password);
      }
    } catch (caught) {
      if (caught instanceof ApiError) {
        setError(caught.message);
        if (caught.code === "email_not_verified") {
          setUnverifiedEmail(email.trim());
        }
      } else {
        setError("Unable to reach the server. Please try again shortly.");
      }
      setSubmitting(false);
    }
  }

  return (
    <main className="app-canvas text-ink relative isolate flex min-h-screen w-full items-center justify-center overflow-hidden px-5 py-10 font-sans">
      <div
        className={`relative z-10 w-full max-w-[420px] space-y-5 transition-all duration-500 ease-out motion-reduce:transition-none ${
          mounted ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
        }`}
      >
        <header className="space-y-2 text-center">
          <p className="chromatic-text text-ink font-display text-4xl font-black tracking-[0.08em] uppercase">
            Auralis
          </p>
          <h1 className="text-muted font-mono text-xs tracking-[0.18em] uppercase">
            {verificationEmail
              ? "Check your inbox"
              : mode === "login"
                ? "Welcome back"
                : "Create account"}
          </h1>
        </header>

        {verificationEmail ? (
          <section className="cyber-panel cyber-frame border-line relative space-y-5 overflow-hidden border-2 p-6 shadow-[0_0_40px_rgba(0,240,255,0.08)] sm:p-8">
            <div className="space-y-2">
              <p className="text-ink-2 font-mono text-[13px] font-bold tracking-[0.16em] uppercase">
                Verify your email
              </p>
              <p className="text-ink font-mono text-sm leading-relaxed">
                We sent a verification link to{" "}
                <span className="text-accent font-bold">{verificationEmail}</span>. Open the link
                before signing in.
              </p>
            </div>

            {error && (
              <p
                role="alert"
                className="border-danger bg-danger-soft text-danger rounded-none border px-3.5 py-2.5 font-mono text-[14px]"
              >
                {error}
              </p>
            )}

            {notice && (
              <p
                role="status"
                className="border-accent/50 bg-accent-soft text-accent rounded-none border px-3.5 py-2.5 font-mono text-[14px]"
              >
                {notice}
              </p>
            )}

            <button
              type="button"
              onClick={() => void resendFor(verificationEmail)}
              disabled={resending}
              className="cyber-cut border-accent/50 bg-accent-soft text-accent hover:border-accent hover:text-ink focus-visible:outline-accent w-full cursor-pointer rounded-none border px-4 py-2.5 font-mono text-sm font-bold tracking-[0.1em] uppercase shadow-[0_0_14px_rgba(0,240,255,0.12)] transition-colors duration-150 hover:bg-[#0a3d50] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
            >
              {resending ? "Sending…" : "Resend email"}
            </button>

            <button
              type="button"
              onClick={backToLogin}
              className="border-line bg-page/70 text-ink hover:border-magenta hover:text-magenta focus-visible:outline-accent w-full cursor-pointer rounded-none border px-4 py-2.5 font-mono text-xs font-bold tracking-[0.08em] uppercase transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              Back to sign in
            </button>
          </section>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="cyber-panel cyber-frame border-line relative space-y-5 overflow-hidden border-2 p-6 shadow-[0_0_40px_rgba(0,240,255,0.08)] sm:p-8"
          >
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="border-line bg-page/70 relative grid grid-cols-2 rounded-none border p-1"
            >
              <span
                aria-hidden="true"
                className={`border-accent bg-subtle pointer-events-none absolute top-1 bottom-1 w-[calc(50%-0.25rem)] border shadow-[0_0_16px_rgba(0,240,255,0.18)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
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
                  className={`relative z-10 cursor-pointer rounded-none px-3 py-2 font-mono text-[14px] font-bold tracking-[0.14em] uppercase transition-colors duration-200 ${
                    mode === tab ? "text-accent" : "text-muted hover:text-magenta"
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
                      <label
                        htmlFor="auth-username"
                        className="text-ink-2 font-mono text-[13px] font-bold tracking-[0.16em] uppercase"
                      >
                        Username
                      </label>
                      <span
                        className={`font-mono text-[13px] tabular-nums transition-colors duration-200 ${
                          usernameValid ? "text-accent" : "text-faint"
                        }`}
                      >
                        {username.length}/30
                      </span>
                    </div>
                    <div className="border-line bg-page focus-within:border-accent flex items-center rounded-none border px-3.5 py-2.5 transition-colors focus-within:shadow-[0_0_16px_rgba(0,240,255,0.12)]">
                      <span className="text-magenta mr-1.5 font-mono text-sm select-none">@</span>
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
                        className="text-ink placeholder:text-faint w-full bg-transparent font-mono text-sm outline-none"
                      />
                    </div>
                    {username.length > 0 && !usernameValid && (
                      <p className="text-warning font-mono text-[13px] transition-opacity duration-200">
                        Use 3-30 lowercase letters, numbers, _ or -.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="auth-email"
                  className="text-ink-2 block font-mono text-[13px] font-bold tracking-[0.16em] uppercase"
                >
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
                  className="border-line bg-page text-ink placeholder:text-faint focus:border-accent w-full rounded-none border px-3.5 py-2.5 font-mono text-sm transition-colors outline-none focus:shadow-[0_0_16px_rgba(0,240,255,0.12)]"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="auth-password"
                    className="text-ink-2 font-mono text-[13px] font-bold tracking-[0.16em] uppercase"
                  >
                    Password
                  </label>
                  {mode === "register" && (
                    <span className="text-faint font-mono text-[13px] transition-opacity duration-200">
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
                  className="border-line bg-page text-ink placeholder:text-faint focus:border-accent w-full rounded-none border px-3.5 py-2.5 font-mono text-sm transition-colors outline-none focus:shadow-[0_0_16px_rgba(0,240,255,0.12)]"
                />
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="border-danger bg-danger-soft text-danger rounded-none border px-3.5 py-2.5 font-mono text-[14px]"
              >
                {error}
              </p>
            )}

            {notice && (
              <p
                role="status"
                className="border-accent/50 bg-accent-soft text-accent rounded-none border px-3.5 py-2.5 font-mono text-[14px]"
              >
                {notice}
              </p>
            )}

            {unverifiedEmail && (
              <button
                type="button"
                onClick={() => void resendFor(unverifiedEmail)}
                disabled={resending}
                className="border-line bg-page/70 text-ink hover:border-magenta hover:text-magenta focus-visible:outline-accent w-full cursor-pointer rounded-none border px-4 py-2.5 font-mono text-xs font-bold tracking-[0.08em] uppercase transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {resending ? "Sending…" : "Resend verification email"}
              </button>
            )}

            <button
              type="submit"
              disabled={!canSubmit}
              className="cyber-cut border-accent/50 bg-accent-soft text-accent hover:border-accent hover:text-ink focus-visible:outline-accent w-full cursor-pointer rounded-none border px-4 py-2.5 font-mono text-sm font-bold tracking-[0.1em] uppercase shadow-[0_0_14px_rgba(0,240,255,0.12)] transition-colors duration-150 hover:bg-[#0a3d50] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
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
              <span className="bg-line-soft h-px flex-1" />
              <span className="text-muted font-mono text-[13px] tracking-[0.2em] uppercase">
                or
              </span>
              <span className="bg-line-soft h-px flex-1" />
            </div>

            <a
              href={loginUrl}
              className="border-line bg-page/70 text-ink hover:border-magenta hover:text-magenta focus-visible:outline-accent flex w-full items-center justify-center gap-2.5 rounded-none border px-4 py-2.5 font-mono text-xs font-bold tracking-[0.08em] uppercase transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <GitHubIcon />
              Continue with GitHub
            </a>
          </form>
        )}

        <p className="text-muted text-center font-mono text-[14px]">
          <a href="/" className="text-ink hover:text-accent font-bold transition-colors">
            Back to player
          </a>
        </p>
      </div>
    </main>
  );
}
