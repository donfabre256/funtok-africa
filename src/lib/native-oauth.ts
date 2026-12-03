import { createLovableAuth } from "@lovable.dev/cloud-auth-js";
import { supabase } from "@/integrations/supabase/client";
import { APP_SERVER_ORIGIN } from "@/lib/native-rpc";

export const NATIVE_OAUTH_SCHEME = "com.funtok.app";
export const NATIVE_OAUTH_RETURN_URL = `${APP_SERVER_ORIGIN}/native-auth-callback`;

export type OAuthTokens = { access_token: string; refresh_token: string };

/** Read tokens from either the query string or the URL fragment. */
export function oauthTokensFromUrl(rawUrl: string): OAuthTokens | null {
  try {
    const url = new URL(rawUrl);
    const query = url.searchParams;
    const fragment = new URLSearchParams(url.hash.replace(/^#/, ""));
    const accessToken = query.get("access_token") ?? fragment.get("access_token");
    const refreshToken = query.get("refresh_token") ?? fragment.get("refresh_token");
    return accessToken && refreshToken ? { access_token: accessToken, refresh_token: refreshToken } : null;
  } catch {
    return null;
  }
}

export function nativeOAuthTokensFromDeepLink(rawUrl: string): OAuthTokens | null {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== `${NATIVE_OAUTH_SCHEME}:` || url.host !== "oauth-callback") return null;
    return oauthTokensFromUrl(rawUrl);
  } catch {
    return null;
  }
}

export function buildNativeOAuthDeepLink(tokens: OAuthTokens): string {
  const params = new URLSearchParams({
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
  });
  return `${NATIVE_OAUTH_SCHEME}://oauth-callback?${params.toString()}`;
}

/** Confirmation links opened from Android return through the published callback. */
export function authReturnUrl(isNative: boolean, webOrigin: string): string {
  return isNative ? NATIVE_OAUTH_RETURN_URL : `${webOrigin.replace(/\/$/, "")}/auth-callback`;
}

/** Use the managed Google broker on the public origin, then deep-link back to the APK. */
export async function signInWithNativeGoogle(): Promise<{ error: Error | null }> {
  const nativeAuth = createLovableAuth({ oauthBrokerUrl: `${APP_SERVER_ORIGIN}/~oauth/initiate` });
  const result = await nativeAuth.signInWithOAuth("google", {
    redirect_uri: NATIVE_OAUTH_RETURN_URL,
    extraParams: { prompt: "select_account" },
  });
  if (result.redirected) return { error: null };
  if (result.error) return { error: result.error };
  const { error } = await supabase.auth.setSession(result.tokens);
  return { error };
}

type NativeOAuthCallbacks = {
  onSignedIn: () => void;
  onError: (message: string) => void;
};

/** Handle both warm deep links and a cold launch from the OAuth/email callback. */
export function registerNativeOAuthListener({ onSignedIn, onError }: NativeOAuthCallbacks): () => void {
  let active = true;
  let removeListener: (() => Promise<void>) | undefined;
  const consumed = new Set<string>();

  const consume = async (rawUrl: string) => {
    if (!active || consumed.has(rawUrl)) return;
    const tokens = nativeOAuthTokensFromDeepLink(rawUrl);
    if (!tokens) return;
    consumed.add(rawUrl);
    const { error } = await supabase.auth.setSession(tokens);
    if (!active) return;
    if (error) onError("Couldn't finish sign-in. Please try again.");
    else onSignedIn();
  };

  void (async () => {
    const [{ Capacitor }, { App }] = await Promise.all([
      import("@capacitor/core"),
      import("@capacitor/app"),
    ]);
    if (!active || !Capacitor.isNativePlatform()) return;

    const listener = await App.addListener("appUrlOpen", ({ url }) => {
      void consume(url);
    });
    if (!active) {
      await listener.remove();
      return;
    }
    removeListener = () => listener.remove();

    const launch = await App.getLaunchUrl();
    if (launch?.url) await consume(launch.url);
  })().catch(() => {
    if (active) onError("Couldn't finish sign-in. Please try again.");
  });

  return () => {
    active = false;
    if (removeListener) void removeListener();
  };
}
