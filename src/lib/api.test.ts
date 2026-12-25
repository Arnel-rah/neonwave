import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api, apiRootUrl, apiUrl, isApiMediaUrl } from "./api";
import { clearSessionToken, setSessionToken } from "./session";

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

describe("api client", () => {
  beforeEach(() => {
    clearSessionToken();
  });

  afterEach(() => {
    clearSessionToken();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("sends the stored session as a bearer token with credentials", async () => {
    setSessionToken("token-1");
    const fetchMock = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>(
      async () => jsonResponse({ username: "nel" }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const user = await api<{ username: string }>("/me");

    expect(user.username).toBe("nel");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(apiUrl("/me"));
    const headers = new Headers(init?.headers);
    expect(headers.get("Authorization")).toBe("Bearer token-1");
    expect(init?.credentials).toBe("include");
  });

  it("keeps an explicit authorization header and omits auth when anonymous", async () => {
    setSessionToken("session-1");
    const fetchMock = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>(
      async () => jsonResponse({ ok: true }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await api("/auth/signup", {
      method: "POST",
      headers: { Authorization: "Bearer pending-1" },
      body: JSON.stringify({ username: "nel" }),
    });

    let headers = new Headers(fetchMock.mock.calls[0][1]?.headers);
    expect(headers.get("Authorization")).toBe("Bearer pending-1");

    clearSessionToken();

    await api("/me");

    headers = new Headers(fetchMock.mock.calls[1][1]?.headers);
    expect(headers.get("Authorization")).toBeNull();
  });

  it("recognizes API media URLs", () => {
    expect(isApiMediaUrl(apiUrl("/discover/jamendo/audio/1"))).toBe(true);
    expect(isApiMediaUrl("https://example.com/track.mp3")).toBe(false);
  });

  it("builds root API URLs outside the versioned API prefix", () => {
    const root = apiRootUrl("/1/submit-listens");
    expect(root.endsWith("/1/submit-listens")).toBe(true);
    expect(root).not.toContain("/api/v1");
  });
});
