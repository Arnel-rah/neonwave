import { beforeEach, describe, expect, it } from "vitest";

import {
  clearSessionToken,
  clearSignupToken,
  consumeAuthFragment,
  getSessionToken,
  getSignupToken,
  setSessionToken,
} from "./session";

describe("auth session storage", () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearSessionToken();
    clearSignupToken();
    window.history.replaceState(null, "", "/");
  });

  it("stores a session token from the URL fragment and cleans the address", () => {
    window.history.replaceState(null, "", "/some?x=1#session=abc123&keep=1");

    consumeAuthFragment();

    expect(getSessionToken()).toBe("abc123");
    expect(window.location.pathname).toBe("/some");
    expect(window.location.search).toBe("?x=1");
    expect(window.location.hash).toBe("#keep=1");
  });

  it("stores a pending signup token from the fragment", () => {
    window.history.replaceState(null, "", "/choose-username#signup=pending-1");

    consumeAuthFragment();

    expect(getSignupToken()).toBe("pending-1");
    expect(window.location.pathname).toBe("/choose-username");
    expect(window.location.hash).toBe("");
  });

  it("does not touch unrelated fragments", () => {
    window.history.replaceState(null, "", "/#section");

    consumeAuthFragment();

    expect(getSessionToken()).toBeNull();
    expect(window.location.hash).toBe("#section");
  });

  it("clears stored tokens", () => {
    setSessionToken("abc123");

    expect(getSessionToken()).toBe("abc123");

    clearSessionToken();

    expect(getSessionToken()).toBeNull();
    expect(window.localStorage.getItem("auralus.session")).toBeNull();
  });
});
