import { StrictMode } from "react";
import ReactDOM from "react-dom/client";

import App from "./App";
import "./App.css";
import { AuthPage } from "./auth/AuthPage";
import { AuthProvider } from "./auth/AuthProvider";
import { ChooseUsername } from "./auth/ChooseUsername";
import { consumeAuthFragment } from "./lib/session";
import { ProfilePage } from "./profile/ProfilePage";

consumeAuthFragment();

const PROFILE_PATH = /^\/u\/([A-Za-z0-9_-]+)\/?$/;
const AUTH_PATH = /^\/(login|register)\/?$/;
const { pathname } = window.location;
const profileMatch = PROFILE_PATH.exec(pathname);
const authMatch = AUTH_PATH.exec(pathname);

function Page() {
  if (pathname === "/choose-username") return <ChooseUsername />;
  if (authMatch) {
    return <AuthPage initialMode={authMatch[1] === "register" ? "register" : "login"} />;
  }
  if (profileMatch) return <ProfilePage username={profileMatch[1].toLowerCase()} />;
  return <App />;
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    <AuthProvider>
      <Page />
    </AuthProvider>
  </StrictMode>,
);
