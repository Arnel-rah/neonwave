const SESSION_KEY = "auralus.session";
const SIGNUP_KEY = "auralus.signup";

let memorySession: string | null = null;
let memorySignup: string | null = null;

function readStorage(key: string, fallback: string | null): string | null {
  try {
    return window.localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, value: string | null): void {
  try {
    if (value === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
    }
  } catch {
    return;
  }
}

export function getSessionToken(): string | null {
  const token = readStorage(SESSION_KEY, memorySession);
  return token || null;
}

export function setSessionToken(token: string | null): void {
  memorySession = token || null;
  writeStorage(SESSION_KEY, memorySession);
}

export function clearSessionToken(): void {
  setSessionToken(null);
}

export function getSignupToken(): string | null {
  const token = readStorage(SIGNUP_KEY, memorySignup);
  return token || null;
}

export function setSignupToken(token: string | null): void {
  memorySignup = token || null;
  writeStorage(SIGNUP_KEY, memorySignup);
}

export function clearSignupToken(): void {
  setSignupToken(null);
}

export function consumeAuthFragment(): void {
  if (typeof window === "undefined") return;
  const raw = window.location.hash.replace(/^#/, "");
  if (!raw) return;

  const params = new URLSearchParams(raw);
  const session = params.get("session");
  const signup = params.get("signup");
  if (!session && !signup) return;

  if (session) setSessionToken(session);
  if (signup) setSignupToken(signup);

  params.delete("session");
  params.delete("signup");
  const rest = params.toString();
  const cleanUrl = `${window.location.pathname}${window.location.search}${rest ? `#${rest}` : ""}`;
  window.history.replaceState(null, "", cleanUrl);
}
