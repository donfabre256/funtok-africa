import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { validateProfilePhoto } from "./profile-photo";
describe("profile photo rules", () => {
  it("accepts a picture at the 5 MB limit and rejects larger files", () => {
    expect(() => validateProfilePhoto({ type: "image/jpeg", size: 5 * 1024 * 1024 })).not.toThrow();
    expect(() => validateProfilePhoto({ type: "image/jpeg", size: 5 * 1024 * 1024 + 1 })).toThrow();
  });
  it("only accepts JPG, PNG and WebP pictures", () => {
    for (const type of ["image/jpeg", "image/png", "image/webp"]) expect(() => validateProfilePhoto({ type, size: 100 })).not.toThrow();
    expect(() => validateProfilePhoto({ type: "image/svg+xml", size: 100 })).toThrow();
  });
});
