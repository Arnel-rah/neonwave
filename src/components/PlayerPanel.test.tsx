import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MobileMiniPlayer, MobilePlayerSheet } from "./PlayerPanel";
import type { Track } from "../types/music";

const currentTrack: Track = {
  id: "track-1",
  number: "01",
  title: "Track One",
  artist: "Artist One",
  album: "Album One",
  year: "2026",
  duration: 180,
  coverUrl: "https://example.com/one.jpg",
};

const nextTrack: Track = {
  id: "track-2",
  number: "02",
  title: "Next Two",
  artist: "Artist Two",
  album: "Album Two",
  year: "2026",
  duration: 200,
  coverUrl: "https://example.com/two.jpg",
};

function playerProps() {
  return {
    currentTrack,
    nextSongs: [nextTrack],
    isPlaying: true,
    currentTime: 30,
    duration: 180,
    shuffle: false,
    repeatMode: "OFF" as const,
    onTogglePlay: vi.fn(),
    onPrev: vi.fn(),
    onNext: vi.fn(),
    onSeek: vi.fn(),
    onToggleShuffle: vi.fn(),
    onCycleRepeat: vi.fn(),
    onSelectTrack: vi.fn(),
  };
}

describe("MobileMiniPlayer", () => {
  afterEach(() => {
    cleanup();
  });

  it("opens the full player and forwards transport actions", () => {
    const onOpen = vi.fn();
    const onTogglePlay = vi.fn();
    const onNext = vi.fn();

    render(
      <MobileMiniPlayer
        currentTrack={currentTrack}
        isPlaying
        currentTime={30}
        duration={180}
        onOpen={onOpen}
        onTogglePlay={onTogglePlay}
        onNext={onNext}
      />,
    );

    expect(screen.getByText("Track One")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Open player: Track One" }));
    fireEvent.click(screen.getByRole("button", { name: "Pause track" }));
    fireEvent.click(screen.getByRole("button", { name: "Next track" }));

    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onTogglePlay).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
  });
});

describe("MobilePlayerSheet", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders a full-screen player with queue and transport controls", () => {
    const props = playerProps();
    const onClose = vi.fn();

    render(<MobilePlayerSheet {...props} onClose={onClose} />);

    expect(screen.getByRole("dialog", { name: "Now playing" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Track One" })).toBeTruthy();
    expect(screen.getByText("Next Two")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Close player" }));
    fireEvent.click(screen.getByRole("button", { name: "Next track" }));
    fireEvent.click(screen.getByRole("button", { name: "Pause track" }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(props.onNext).toHaveBeenCalledTimes(1);
    expect(props.onTogglePlay).toHaveBeenCalledTimes(1);
  });
});
