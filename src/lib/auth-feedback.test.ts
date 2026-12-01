import { describe, expect, it } from "vitest";
import { authFeedback } from "./auth-feedback";

describe("Authentication failure categories", () => {
  it("does not treat a network failure as bad credentials", () => {
    expect(authFeedback({ message: "Failed to fetch" })).not.toEqual(authFeedback({ message: "Invalid login credentials", code: "invalid_credentials" }));
  });
  it("distinguishes unconfirmed email from bad credentials", () => {
    expect(authFeedback({ message: "Email not confirmed", code: "email_not_confirmed" })).not.toEqual(authFeedback({ message: "Invalid login credentials" }));
  });
  it("hides unexpected provider details", () => {
    const detail = "Internal provider trace at private-service";
    expect(authFeedback({ message: detail })).not.toContain(detail);
  });
});