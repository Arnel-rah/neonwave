import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "../../lib/api";
import type { PublicTrends } from "../../types/trends";
import { TrendsPanel } from "../TrendsPanel";
import { TRENDS_PERIOD_STORAGE_KEY } from "../trends";

vi.mock("../../lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../lib/api")>();
  return { ...actual, api: vi.fn() };
});

const apiMock = vi.mocked(api);

const weekTrends: PublicTrends = {
  period: "week",
  scrobbles: 42,
  listeners: 7,
  artists: 5,
  albums: 6,
  top_artists: [{ artist: "Neon Artist", plays: 12, listeners: 5, minutes: 40 }],
  top_albums: [
    {
      album: "Midnight Drive",
      artist: "Neon Artist",
      plays: 9,
      listeners: 4,
      minutes: 30,
      cover_url: null,
    },
  ],
  top_tracks: [
    {
      title: "Afterglow",
      artist: "Neon Artist",
      album: "Midnight Drive",
      plays: 8,
      listeners: 4,
      cover_url: null,
    },
  ],
};

const monthTrends: PublicTrends = {
  ...weekTrends,
  period: "month",
  scrobbles: 84,
  listeners: 11,
  top_artists: [{ artist: "Monthly Artist", plays: 22, listeners: 9, minutes: 70 }],
};

describe("TrendsPanel", () => {
  beforeEach(() => {
    apiMock.mockReset();
    window.localStorage.clear();
  });

  afterEach(cleanup);

  it("renders public rankings and switches period", async () => {
    apiMock.mockImplementation(((path: string) => {
      if (path === "/discover/trends?period=week") return Promise.resolve(weekTrends);
      if (path === "/discover/trends?period=month") return Promise.resolve(monthTrends);
      return Promise.reject(new Error(`Unexpected path: ${path}`));
    }) as typeof api);

    render(<TrendsPanel />);

    expect(await screen.findByText("Afterglow")).toBeTruthy();
    expect(screen.getByText("Midnight Drive")).toBeTruthy();
    expect(screen.getByText("Neon Artist")).toBeTruthy();
    expect(screen.getByText("42")).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: "Month" }));

    expect(await screen.findByText("Monthly Artist")).toBeTruthy();
    expect(screen.getByText("84")).toBeTruthy();
    expect(apiMock).toHaveBeenCalledWith("/discover/trends?period=month");
    expect(window.localStorage.getItem(TRENDS_PERIOD_STORAGE_KEY)).toBe("month");
  });

  it("restores the saved period on mount", async () => {
    window.localStorage.setItem(TRENDS_PERIOD_STORAGE_KEY, "year");
    apiMock.mockImplementation(((path: string) => {
      if (path === "/discover/trends?period=year") {
        return Promise.resolve({
          ...weekTrends,
          period: "year",
          top_artists: [{ artist: "Yearly Artist", plays: 60, listeners: 12, minutes: 180 }],
        });
      }
      return Promise.reject(new Error(`Unexpected path: ${path}`));
    }) as typeof api);

    render(<TrendsPanel />);

    expect(await screen.findByText("Yearly Artist")).toBeTruthy();
    expect(apiMock).toHaveBeenCalledWith("/discover/trends?period=year");
  });

  it("shows an empty state when there are no public listens", async () => {
    apiMock.mockResolvedValue({
      ...weekTrends,
      scrobbles: 0,
      listeners: 0,
      artists: 0,
      albums: 0,
      top_artists: [],
      top_albums: [],
      top_tracks: [],
    });

    render(<TrendsPanel />);

    expect(await screen.findByText("No public listens in this period")).toBeTruthy();
  });

  it("shows an error when trends cannot be loaded", async () => {
    apiMock.mockRejectedValue(new Error("offline"));

    render(<TrendsPanel />);

    expect(await screen.findByRole("alert")).toBeTruthy();
  });
});
