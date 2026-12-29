import { lazy, Suspense, type ReactNode } from "react";

import App from "./App";
import { LoadingSignal } from "./components/ui/LoadingSignal";

const AuthPage = lazy(() =>
  import("./auth/AuthPage").then((module) => ({ default: module.AuthPage })),
);
const ChooseUsername = lazy(() =>
  import("./auth/ChooseUsername").then((module) => ({ default: module.ChooseUsername })),
);
const ProfilePage = lazy(() =>
  import("./profile/ProfilePage").then((module) => ({ default: module.ProfilePage })),
);

const PROFILE_PATH = /^\/u\/([A-Za-z0-9_-]+)\/?$/;
const AUTH_PATH = /^\/(login|register)\/?$/;

function PageFallback() {
  return (
    <main className="app-canvas flex min-h-screen items-center justify-center">
      <LoadingSignal label="Loading" className="text-accent" />
    </main>
  );
}

export function Page({ pathname = window.location.pathname }: { pathname?: string }) {
  const profileMatch = PROFILE_PATH.exec(pathname);
  const authMatch = AUTH_PATH.exec(pathname);
  let content: ReactNode;

  if (pathname === "/choose-username") {
    content = <ChooseUsername />;
  } else if (authMatch) {
    content = <AuthPage initialMode={authMatch[1] === "register" ? "register" : "login"} />;
  } else if (profileMatch) {
    content = <ProfilePage username={profileMatch[1].toLowerCase()} />;
  } else {
    content = <App />;
  }

  return <Suspense fallback={<PageFallback />}>{content}</Suspense>;
}
