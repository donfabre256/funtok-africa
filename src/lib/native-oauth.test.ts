import { describe, expect, it } from "vitest";
import {
  authReturnUrl,
  buildNativeOAuthDeepLink,
  NATIVE_OAUTH_RETURN_URL,
  nativeOAuthTokensFromDeepLink,
  oauthTokensFromUrl,
} from "@/lib/native-oauth";

describe("native authentication returns", () => {
  it("uses the published callback instead of the APK localhost origin", () => {
    expect(NATIVE_OAUTH_RETURN_URL).toBe("https://funtok-africa.lovable.app/native-auth-callback");
    expect(authReturnUrl(true, "https://localhost")).toBe(NATIVE_OAUTH_RETURN_URL);
    expect(authReturnUrl(false, "https://funtok-africa.lovable.app")).toBe(
      "https://funtok-africa.lovable.app/auth-callback",
    );
  });

  it("reads OAuth tokens from query strings and fragments", () => {
    expect(oauthTokensFromUrl("https://funtok-africa.lovable.app/auth-callback?access_token=a&refresh_token=r")).toEqual({
      access_token: "a",
      refresh_token: "r",
    });
    expect(oauthTokensFromUrl("https://funtok-africa.lovable.app/auth-callback#access_token=b&refresh_token=s")).toEqual({
      access_token: "b",
      refresh_token: "s",
    });
  });

  it("round-trips tokens through the Funtok deep link", () => {
    const link = buildNativeOAuthDeepLink({ access_token: "a token", refresh_token: "r/token" });
    expect(nativeOAuthTokensFromDeepLink(link)).toEqual({ access_token: "a token", refresh_token: "r/token" });
  });

  it("rejects unrelated deep links and incomplete credentials", () => {
    expect(nativeOAuthTokensFromDeepLink("https://funtok-africa.lovable.app/?access_token=a&refresh_token=r")).toBeNull();
    expect(nativeOAuthTokensFromDeepLink("com.funtok.app://oauth-callback?access_token=a")).toBeNull();
  });
});
