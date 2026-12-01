import { describe, expect, it } from "vitest";
import { shouldOffer } from "./use-fire-media";

describe("Fire connection negotiation", () => {
  const host = { user_id: "a", role: "host" };
  const guest = { user_id: "b", role: "guest" };
  const viewer = { user_id: "c", role: "viewer" };
  it("only the host starts the participant connection to avoid colliding offers", () => {
    expect(shouldOffer(host, guest)).toBe(true);
    expect(shouldOffer(guest, host)).toBe(false);
  });
  it("both creators send their stream to viewers", () => {
    expect(shouldOffer(host, viewer)).toBe(true);
    expect(shouldOffer(guest, viewer)).toBe(true);
  });
  it("viewers never start camera connections or connect to each other", () => {
    expect(shouldOffer(viewer, host)).toBe(false);
    expect(shouldOffer(viewer, viewer)).toBe(false);
  });
});