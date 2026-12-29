import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { apiRootUrl, ApiError } from "../lib/api";
import type {
  LastFmConnection,
  ListenBrainzToken,
  ListenBrainzTokenList,
  LastFmStatus,
} from "../types/interop";
import { InteropPanel } from "./InteropPanel";

const apiMock = vi.hoisted(() => vi.fn<(path: string, init?: RequestInit) => Promise<unknown>>());

const authState = vi.hoisted(() => ({
  user: {
    id: 1,
    username: "nel",
    display_name: null as string | null,
    avatar_url: null as string | null,
    is_public: true,
    imports_private: true,
  },
  setImportsPrivate: vi.fn<(isPrivate: boolean) => Promise<void>>(),
}));

vi.mock("../auth/AuthContext", () => ({
  useAuth: () => authState,
}));

vi.mock("../lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/api")>();
  return { ...actual, api: apiMock };
});

function jsonBody(init?: RequestInit): Record<string, unknown> {
  return init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
}

function spotifyFile(name: string, content: string): File {
  const file = new File([content], name, { type: "application/json" });
  Object.defineProperty(file, "text", { value: async () => content });
  return file;
}

const initialConnection: LastFmConnection = {
  lastfm_username: "nel_fm",
  newest_played_at: "2024-02-10T00:00:00Z",
  oldest_played_at: "2024-01-01T00:00:00Z",
  last_synced_at: null,
  created_at: "2024-01-01T00:00:00Z",
  updated_at: "2024-01-01T00:00:00Z",
};

describe("InteropPanel", () => {
  let tokens: ListenBrainzToken[];
  let configured: boolean;
  let connection: LastFmConnection | null;
  let imported: number;
  let nextId: number;
  let spotifyCalls: number;
  let spotifyFailure: string | null;

  beforeEach(() => {
    authState.user = {
      id: 1,
      username: "nel",
      display_name: null,
      avatar_url: null,
      is_public: true,
      imports_private: true,
    };
    authState.setImportsPrivate.mockReset();
    authState.setImportsPrivate.mockImplementation(async (isPrivate: boolean) => {
      authState.user = { ...authState.user, imports_private: isPrivate };
    });
    apiMock.mockReset();

    tokens = [
      {
        id: 1,
        label: "Laptop",
        token_prefix: "nw_lb_laptop",
        created_at: "2024-01-01T00:00:00Z",
        last_used_at: null,
      },
    ];
    configured = true;
    connection = null;
    imported = 0;
    nextId = 2;
    spotifyCalls = 0;
    spotifyFailure = null;

    apiMock.mockImplementation(async (path, init) => {
      const method = init?.method ?? "GET";
      const body = jsonBody(init);

      if (path === "/me/listenbrainz/tokens" && method === "GET") {
        const data: ListenBrainzTokenList = { items: tokens };
        return data;
      }
      if (path === "/me/listenbrainz/tokens" && method === "POST") {
        const record: ListenBrainzToken = {
          id: nextId++,
          label: typeof body.label === "string" && body.label ? body.label : "ListenBrainz",
          token_prefix: "nw_lb_new_plain",
          created_at: "2024-01-02T00:00:00Z",
          last_used_at: null,
        };
        tokens = [record, ...tokens];
        return { ...record, token: "nw_lb_new_plaintext_token" };
      }
      if (path.startsWith("/me/listenbrainz/tokens/") && method === "DELETE") {
        const parts = path.split("/");
        const id = Number(parts[parts.length - 1]);
        tokens = tokens.filter((token) => token.id !== id);
        return undefined;
      }
      if (path === "/integrations/lastfm" && method === "GET") {
        const status: LastFmStatus = { configured, connection, imported_scrobbles: imported };
        return status;
      }
      if (path === "/integrations/lastfm" && method === "PUT") {
        const username = String(body.username);
        if (username === "missing") {
          throw new ApiError(404, "not_found", "Last.fm user not found");
        }
        connection = { ...initialConnection, lastfm_username: username };
        return { configured, connection, imported_scrobbles: imported } satisfies LastFmStatus;
      }
      if (path === "/integrations/lastfm" && method === "DELETE") {
        connection = null;
        imported = 0;
        return undefined;
      }
      if (path === "/integrations/lastfm/import" && method === "POST") {
        if (typeof body.before === "string") {
          imported += 5;
          if (connection) {
            connection = { ...connection, last_synced_at: "2024-01-02T00:00:00Z" };
          }
          return {
            fetched: 50,
            imported: 5,
            duplicates: 40,
            skipped: 5,
          };
        }
        imported += 42;
        if (connection) {
          connection = { ...connection, last_synced_at: "2024-01-02T00:00:00Z" };
        }
        return {
          fetched: 50,
          imported: 42,
          duplicates: 5,
          skipped: 3,
          next_before: "2024-02-01T00:00:00Z",
        };
      }
      if (path === "/integrations/lastfm/sync" && method === "POST") {
        imported += 2;
        if (connection) {
          connection = { ...connection, last_synced_at: "2024-01-03T00:00:00Z" };
        }
        return {
          fetched: 10,
          imported: 2,
          duplicates: 7,
          skipped: 1,
        };
      }
      if (path === "/integrations/spotify/import" && method === "POST") {
        if (spotifyFailure) {
          throw new ApiError(422, "validation_failed", spotifyFailure);
        }
        spotifyCalls += 1;
        return spotifyCalls === 1
          ? { fetched: 4, imported: 3, duplicates: 1, skipped: 0 }
          : { fetched: 2, imported: 2, duplicates: 0, skipped: 0 };
      }
      throw new Error(`unexpected request: ${method} ${path}`);
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("copies the endpoint, creates tokens once, and revokes them", async () => {
    render(<InteropPanel />);

    expect(screen.getByRole("heading", { name: "Integrations" })).toBeTruthy();
    expect(screen.getByText(apiRootUrl("/1/submit-listens"))).toBeTruthy();
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Revoke token Laptop" })).toBeTruthy();
    });
    expect(screen.getByText("nw_lb_laptop…")).toBeTruthy();
    expect(screen.getByText(/Never used/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Token label"), { target: { value: " Phone " } });
    fireEvent.click(screen.getByRole("button", { name: "Generate token" }));

    await waitFor(() => {
      expect(screen.getByRole("region", { name: "New ListenBrainz token" })).toBeTruthy();
    });
    const region = screen.getByRole("region", { name: "New ListenBrainz token" });
    expect(region.textContent).toContain("nw_lb_new_plaintext_token");
    expect(region.textContent).toContain("shown once");
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Revoke token Phone" })).toBeTruthy();
    });
    expect(screen.getByRole("button", { name: "Revoke token Laptop" })).toBeTruthy();

    const post = apiMock.mock.calls.find(
      ([path, init]) => path === "/me/listenbrainz/tokens" && init?.method === "POST",
    );
    expect(jsonBody(post?.[1])).toEqual({ label: "Phone" });

    fireEvent.click(screen.getByRole("button", { name: "Revoke token Phone" }));

    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "Revoke token Phone" })).toBeNull();
    });
    expect(screen.queryByRole("region", { name: "New ListenBrainz token" })).toBeNull();
    expect(screen.getByRole("button", { name: "Revoke token Laptop" })).toBeTruthy();
    const revoke = apiMock.mock.calls.find(
      ([path, init]) => path.startsWith("/me/listenbrainz/tokens/") && init?.method === "DELETE",
    );
    expect(revoke?.[0]).toBe("/me/listenbrainz/tokens/2");
  });

  it("connects Last.fm, paginates imports, syncs, toggles privacy, and disconnects", async () => {
    render(<InteropPanel />);

    await waitFor(() => {
      expect(screen.getByLabelText("Last.fm username")).toBeTruthy();
    });
    fireEvent.change(screen.getByLabelText("Last.fm username"), {
      target: { value: "nel_fm" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Connect Last.fm" }));

    await waitFor(() => {
      expect(screen.getByText("@nel_fm")).toBeTruthy();
    });
    expect(screen.getByRole("button", { name: "Import recent" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Import older" })).toBeNull();
    expect(screen.getByText(/Not synced yet/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Import recent" }));

    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe(
        "Fetched 50 · Imported 42 · Duplicates 5 · Skipped 3",
      );
    });
    expect(screen.getByRole("button", { name: "Import older" })).toBeTruthy();
    await waitFor(() => {
      expect(
        screen.getByText(
          (_, element) =>
            element?.tagName === "P" && (element.textContent ?? "").includes("Last synced"),
        ),
      ).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "Import older" }));

    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe(
        "Fetched 50 · Imported 5 · Duplicates 40 · Skipped 5",
      );
    });
    expect(screen.queryByRole("button", { name: "Import older" })).toBeNull();
    const olderImport = apiMock.mock.calls.find(
      ([path, init]) =>
        path === "/integrations/lastfm/import" && jsonBody(init).before === "2024-02-01T00:00:00Z",
    );
    expect(olderImport).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Sync now" }));

    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe(
        "Fetched 10 · Imported 2 · Duplicates 7 · Skipped 1",
      );
    });
    const sync = apiMock.mock.calls.find(
      ([path, init]) => path === "/integrations/lastfm/sync" && init?.method === "POST",
    );
    expect(sync?.[1]?.body).toBeUndefined();

    const privacySwitch = screen.getByRole("switch", {
      name: "Keep imported listens private",
    });
    expect(privacySwitch.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(privacySwitch);

    await waitFor(() => {
      expect(authState.setImportsPrivate).toHaveBeenCalledWith(false);
    });
    await waitFor(() => {
      expect(
        screen
          .getByRole("switch", { name: "Keep imported listens private" })
          .getAttribute("aria-checked"),
      ).toBe("false");
    });

    fireEvent.click(screen.getByRole("button", { name: "Disconnect Last.fm" }));

    await waitFor(() => {
      expect(screen.getByLabelText("Last.fm username")).toBeTruthy();
    });
    expect(screen.queryByText("@nel_fm")).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
    const disconnect = apiMock.mock.calls.find(
      ([path, init]) => path === "/integrations/lastfm" && init?.method === "DELETE",
    );
    expect(disconnect).toBeTruthy();
  });

  it("imports multiple Spotify export files and aggregates the summary", async () => {
    render(<InteropPanel />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Import Spotify export" })).toBeTruthy();
    });
    const input = screen.getByLabelText("Spotify export files");
    const firstBody = JSON.stringify([{ track: "one" }]);
    const secondBody = JSON.stringify([{ track: "two" }]);
    fireEvent.change(input, {
      target: {
        files: [
          spotifyFile("Streaming_History_Audio_2023_0.json", firstBody),
          spotifyFile("Streaming_History_Audio_2024_0.json", secondBody),
        ],
      },
    });

    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe(
        "Fetched 6 · Imported 5 · Duplicates 1 · Skipped 0",
      );
    });
    const spotifyRequests = apiMock.mock.calls.filter(
      ([path, init]) => path === "/integrations/spotify/import" && init?.method === "POST",
    );
    expect(spotifyRequests.map(([, init]) => init?.body)).toEqual([firstBody, secondBody]);
  });

  it("rejects non-JSON Spotify files and shows import errors", async () => {
    spotifyFailure = "file is not a valid Spotify streaming history export";
    render(<InteropPanel />);

    const input = screen.getByLabelText("Spotify export files");
    fireEvent.change(input, {
      target: { files: [spotifyFile("Streaming_History_Audio_0.json", "{}")] },
    });

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe(spotifyFailure);
    });

    fireEvent.change(input, {
      target: { files: [spotifyFile("my_spotify_data.zip", "zip")] },
    });
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain("Unzip the Spotify export");
    });
  });

  it("explains when Last.fm is not configured and shows user lookup errors", async () => {
    configured = false;
    render(<InteropPanel />);

    await waitFor(() => {
      expect(screen.getByText("Last.fm import is not configured on this server.")).toBeTruthy();
    });
    expect(screen.queryByLabelText("Last.fm username")).toBeNull();

    cleanup();
    configured = true;
    render(<InteropPanel />);
    await waitFor(() => {
      expect(screen.getByLabelText("Last.fm username")).toBeTruthy();
    });
    fireEvent.change(screen.getByLabelText("Last.fm username"), {
      target: { value: "missing" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Connect Last.fm" }));

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("Last.fm user not found");
    });
  });
});
