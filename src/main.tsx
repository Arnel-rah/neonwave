import { StrictMode } from "react";
import ReactDOM from "react-dom/client";

import App from "./App";
import "./App.css";
import { AuthProvider } from "./auth/AuthProvider";
import { ChooseUsername } from "./auth/ChooseUsername";

const isChooseUsername = window.location.pathname === "/choose-username";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    <AuthProvider>{isChooseUsername ? <ChooseUsername /> : <App />}</AuthProvider>
  </StrictMode>,
);
