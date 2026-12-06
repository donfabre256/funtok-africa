import { describe, expect, it } from "vitest";
import {
  authReturnUrl,
  buildNativeOAuthDeepLink,
  NATIVE_OAUTH_RETURN_URL,
  nativeOAuthTokensFromDeepLink,
  nativeGoogleBrokerUrl,
  oauthTokensFromUrl,
} from "@/lib/native-oauth";

describe("native authentication returns", () => {
  it("opens Google's public broker with an APK callback, not an embedded localhost page", () => {
    const url = new URL(nativeGoogleBrokerUrl("test-state"));
    expect(url.origin).toBe("https://funtok-africa.lovable.app");
    expect(url.pathname).toBe("/~oauth/initiate");
    expect(url.searchParams.get("provider")).toBe("google");
    expect(url.searchParams.get("redirect_uri")).toBe(NATIVE_OAUTH_RETURN_URL);
    expect(url.searchParams.get("state")).toBe("test-state");
  });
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
