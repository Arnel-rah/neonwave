import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import "./App.css";

type RepeatMode = "OFF" | "ONE" | "ALL";
type RuntimeStatus = "connecting" | "native" | "preview" | "error";

const repeatModes: RepeatMode[] = ["OFF", "ONE", "ALL"];

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function App() {
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>("ALL");
  const [clock, setClock] = useState(() => new Date());
  const [version, setVersion] = useState("0.1.0");
  const [runtime, setRuntime] = useState<RuntimeStatus>("connecting");
  const [runtimeError, setRuntimeError] = useState("");

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!("__TAURI_INTERNALS__" in window)) {
      setRuntime("preview");
      return;
    }

    let active = true;
    invoke<string>("app_version")
      .then((appVersion) => {
        if (active) {
          setVersion(appVersion);
          setRuntime("native");
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setRuntimeError(errorText(error));
          setRuntime("error");
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
      if (
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable ||
          event.target.closest("input, textarea, select"))
      ) {
        return;
      }

      const key = event.key.toLowerCase();
      if (key === "s") {
        setShuffle((current) => !current);
      } else if (key === "r") {
        setRepeat((current) => {
          const currentIndex = repeatModes.indexOf(current);
          return repeatModes[(currentIndex + 1) % repeatModes.length];
        });
      } else if (
        (key === "q" || key === "escape") &&
        "__TAURI_INTERNALS__" in window
      ) {
        void getCurrentWindow()
          .close()
          .catch((error: unknown) => {
            setRuntimeError(errorText(error));
            setRuntime("error");
          });
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const runtimeLabel = {
    connecting: "CONNECTING",
    native: "SYSTEM ONLINE",
    preview: "BROWSER PREVIEW",
    error: "BACKEND ERROR",
  }[runtime];
  const repeatIndex = repeatModes.indexOf(repeat);
  const time = new Intl.DateTimeFormat("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(clock);

  function cycleRepeat() {
    setRepeat((current) => {
      const currentIndex = repeatModes.indexOf(current);
      return repeatModes[(currentIndex + 1) % repeatModes.length];
    });
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <a className="wordmark" href="#main" aria-label="Neon Wave home">
            <span>NEON</span>
            <span className="wordmark-slashes">//</span>
            <span>WAVE</span>
          </a>
          <p className="brand-caption">PERSONAL AUDIO PLAYER</p>
        </div>

        <nav className="status-bar" aria-label="Player settings">
          <div
            className={`status-item system-status ${runtime}`}
            aria-live="polite"
            title={runtime === "error" ? runtimeError : undefined}
          >
            <span className="status-dot" aria-hidden="true" />
            <span className="status-label">{runtimeLabel}</span>
          </div>

          <button
            className="status-item status-button"
            type="button"
            aria-pressed={shuffle}
            onClick={() => setShuffle((current) => !current)}
          >
            <span className="status-label">SHUFFLE</span>
            <span className={shuffle ? "status-value active" : "status-value"}>
              {shuffle ? "ON" : "OFF"}
            </span>
          </button>

          <button
            className="status-item status-button"
            type="button"
            aria-label={`Repeat mode ${repeat}. Activate to change mode.`}
            onClick={cycleRepeat}
          >
            <span className="status-label">REPEAT</span>
            <span className="status-value">{repeat}</span>
          </button>

          <time className="status-item clock" dateTime={clock.toISOString()}>
            <span className="status-label">LOCAL TIME</span>
            <span className="status-value">{time}</span>
          </time>
        </nav>
      </header>

      <main className="welcome" id="main">
        <p className="eyebrow">NEON//WAVE&nbsp; / &nbsp;{version}</p>
        <h1>
          Your space
          <br />
          <span>for listening.</span>
        </h1>
        <p className="welcome-copy">
          A quiet interface for the music you love.
          <br />
          Shuffle and repeat are ready when you are.
        </p>

        {runtime === "error" && (
          <p className="runtime-error" role="alert">
            Could not connect to the Rust backend: {runtimeError}
          </p>
        )}

        <div className="shortcut-hints" aria-label="Keyboard shortcuts">
          <span>
            <kbd>S</kbd> shuffle
          </span>
          <span>
            <kbd>R</kbd> repeat · {repeatModes[(repeatIndex + 1) % 3]}
          </span>
          <span>
            <kbd>Q</kbd> quit
          </span>
        </div>
      </main>
    </div>
  );
}

export default App;
