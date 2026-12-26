import { StrictMode } from "react";
import ReactDOM from "react-dom/client";

import "./App.css";
import { AuthProvider } from "./auth/AuthProvider";
import { consumeAuthFragment } from "./lib/session";
import { Page } from "./Page";

consumeAuthFragment();

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    <AuthProvider>
      <Page />
    </AuthProvider>
  </StrictMode>,
);
