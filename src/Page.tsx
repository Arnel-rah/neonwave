import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";

import App from "./App";
import { LoadingSignal } from "./components/ui/LoadingSignal";

const AuthPage = lazy(() =>
  import("./auth/AuthPage").then((module) => ({ default: module.AuthPage })),
);
const ChooseUsername = lazy(() =>
  import("./auth/ChooseUsername").then((module) => ({ default: module.ChooseUsername })),
);
const VerifyEmailPage = lazy(() =>
  import("./auth/VerifyEmailPage").then((module) => ({ default: module.VerifyEmailPage })),
);
const ProfilePage = lazy(() =>
  import("./profile/ProfilePage").then((module) => ({ default: module.ProfilePage })),
);

const PROFILE_PATH = /^\/u\/([A-Za-z0-9_-]+)\/?$/;
const AUTH_PATH = /^\/(login|register)\/?$/;
const VERIFY_EMAIL_PATH = /^\/verify-email\/?$/;

function PageFallback() {
  return (
    <main className="app-canvas flex min-h-screen items-center justify-center">
      <LoadingSignal label="Loading" className="text-accent" />
    </main>
  );
}

function shouldHandleClientNavigation(url: URL, current: URL): boolean {
  if (url.origin !== current.origin) return false;
  if (PROFILE_PATH.test(url.pathname)) return true;
  return url.pathname === "/" && url.search === "" && url.hash === "";
}

export function Page({ pathname: pathnameProp }: { pathname?: string } = {}) {
  const [browserPathname, setBrowserPathname] = useState(() => window.location.pathname);
  const pathname = pathnameProp ?? browserPathname;
  const browserControlled = pathnameProp === undefined;

  useEffect(() => {
    if (!browserControlled) return;
    const onPopState = () => setBrowserPathname(window.location.pathname);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [browserControlled]);

  useEffect(() => {
    if (!browserControlled) return;
    const onClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      const clicked = event.target instanceof Element ? event.target.closest("a") : null;
      if (!clicked || clicked.target === "_blank" || clicked.hasAttribute("download")) return;
      const href = clicked.getAttribute("href");
      if (!href || href.startsWith("#")) return;

      const current = new URL(window.location.href);
      const next = new URL(clicked.href, current);
      if (!shouldHandleClientNavigation(next, current)) return;

      event.preventDefault();
      const nextAddress = `${next.pathname}${next.search}${next.hash}`;
      if (nextAddress === `${current.pathname}${current.search}${current.hash}`) return;
      window.history.pushState(null, "", nextAddress);
      setBrowserPathname(next.pathname);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [browserControlled]);

  if (pathname === "/choose-username") {
    return (
      <Suspense fallback={<PageFallback />}>
        <ChooseUsername />
      </Suspense>
    );
  }

  if (VERIFY_EMAIL_PATH.test(pathname)) {
    return (
      <Suspense fallback={<PageFallback />}>
        <VerifyEmailPage />
      </Suspense>
    );
  }

  const authMatch = AUTH_PATH.exec(pathname);
  if (authMatch) {
    return (
      <Suspense fallback={<PageFallback />}>
        <AuthPage initialMode={authMatch[1] === "register" ? "register" : "login"} />
      </Suspense>
    );
  }

  const profileMatch = PROFILE_PATH.exec(pathname);
  let profile: ReactNode = null;
  if (profileMatch) {
    profile = (
      <Suspense fallback={<PageFallback />}>
        <ProfilePage username={profileMatch[1].toLowerCase()} />
      </Suspense>
    );
  }

  return (
    <>
      <div className={profileMatch ? "hidden" : undefined}>
        <App active={!profileMatch} />
      </div>
      {profile}
    </>
  );
}
