import { useEffect, useRef, useState } from "react";

import { LoadingSignal } from "../components/ui/LoadingSignal";
import { ApiError, api } from "../lib/api";

type VerifyState = "loading" | "success" | "error";

export function VerifyEmailPage() {
  const token = new URLSearchParams(window.location.search).get("token")?.trim() ?? "";
  const [state, setState] = useState<VerifyState>(token ? "loading" : "error");
  const [error, setError] = useState(token ? null : "Verification token is missing.");
  const [username, setUsername] = useState<string | null>(null);
  const requestedToken = useRef<string | null>(null);

  useEffect(() => {
    if (!token || requestedToken.current === token) return;
    requestedToken.current = token;
    api<{ username: string }>("/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ token }),
    })
      .then((response) => {
        setUsername(response.username);
        setState("success");
      })
      .catch((caught: unknown) => {
        setError(
          caught instanceof ApiError
            ? caught.message
            : "Unable to reach the server. Please try again shortly.",
        );
        setState("error");
      });
  }, [token]);

  return (
    <main className="app-canvas text-ink relative isolate flex min-h-screen w-full items-center justify-center overflow-hidden px-5 py-10 font-sans">
      <div className="relative z-10 w-full max-w-[420px] space-y-5">
        <header className="space-y-2 text-center">
          <p className="chromatic-text text-ink font-display text-4xl font-black tracking-[0.08em] uppercase">
            Auralis
          </p>
          <h1 className="text-muted font-mono text-xs tracking-[0.18em] uppercase">
            Email verification
          </h1>
        </header>

        <section className="cyber-panel cyber-frame border-line relative space-y-5 overflow-hidden border-2 p-6 shadow-[0_0_40px_rgba(0,240,255,0.08)] sm:p-8">
          {state === "loading" && (
            <div className="flex justify-center py-4">
              <LoadingSignal label="Verifying email" className="text-accent" />
            </div>
          )}

          {state === "success" && (
            <div className="space-y-3 text-center">
              <p className="text-accent font-mono text-[13px] font-bold tracking-[0.18em] uppercase">
                Email verified
              </p>
              <p className="text-ink font-mono text-sm leading-relaxed">
                {username ? `@${username}, your` : "Your"} email address is confirmed. You can sign
                in now.
              </p>
            </div>
          )}

          {state === "error" && (
            <div className="space-y-3">
              <p
                role="alert"
                className="border-danger bg-danger-soft text-danger rounded-none border px-3.5 py-2.5 font-mono text-[14px]"
              >
                {error}
              </p>
              <p className="text-muted text-center font-mono text-[14px]">
                Try signing in again to request a fresh verification link.
              </p>
            </div>
          )}

          <a
            href="/login"
            className="cyber-cut border-accent/50 bg-accent-soft text-accent hover:border-accent hover:text-ink focus-visible:outline-accent flex w-full items-center justify-center rounded-none border px-4 py-2.5 font-mono text-sm font-bold tracking-[0.1em] uppercase shadow-[0_0_14px_rgba(0,240,255,0.12)] transition-colors duration-150 hover:bg-[#0a3d50] focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            Continue to sign in
          </a>
        </section>
      </div>
    </main>
  );
}
