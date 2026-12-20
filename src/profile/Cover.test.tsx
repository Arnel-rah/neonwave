import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { Cover } from "./Cover";

afterEach(cleanup);

describe("Cover", () => {
  it("renders a generated artwork when no cover URL is available", () => {
    render(<Cover url={null} alt="Medicine" />);

    const image = screen.getByRole("img", { name: "Medicine" });
    expect(image.getAttribute("src")?.startsWith("data:image/svg+xml")).toBe(true);
  });

  it("renders the remote cover and falls back when loading fails", () => {
    render(<Cover url="https://example.com/cover.jpg" alt="Medicine" />);

    const image = screen.getByRole("img", { name: "Medicine" });
    expect(image.getAttribute("src")).toBe("https://example.com/cover.jpg");

    fireEvent.error(image);
    expect(image.getAttribute("src")?.startsWith("data:image/svg+xml")).toBe(true);
  });
});
