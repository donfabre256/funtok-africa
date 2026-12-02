import type { HttpOptions, HttpResponse } from "@capacitor/core";

export const APP_SERVER_ORIGIN = "https://funtok-africa.lovable.app";

/** Keep the generated RPC serialization; only replace its native transport. */
export function createNativeRpcFetch(origin: string, requestNative: (options: HttpOptions) => Promise<HttpResponse>): typeof fetch {
  return async (input, init) => {
    const source = input instanceof Request ? input : new URL(String(input), origin).href;
    const request = new Request(source, init);
    const target = new URL(request.url);
    if (target.origin !== origin || !target.pathname.startsWith("/_serverFn/")) {
      return fetch(input, init);
    }
    target.protocol = "https:";
    target.host = new URL(APP_SERVER_ORIGIN).host;
    const headers = Object.fromEntries(request.headers.entries());
    // Native HTTP, unlike WebView fetch, can contact the trusted server directly.
    // Auth headers remain untouched; server authentication and CSRF stay enabled.
    for (const key of Object.keys(headers)) {
      if (key.startsWith("sec-fetch-") || key === "origin" || key === "host") delete headers[key];
    }
    headers["Origin"] = APP_SERVER_ORIGIN;
    if (request.signal.aborted) throw new DOMException("Request aborted", "AbortError");
    const response = await requestNative({
      url: target.href, method: request.method, headers,
      ...(request.method !== "GET" && request.method !== "HEAD" ? { data: await request.text() } : {}),
      responseType: "text", connectTimeout: 30_000, readTimeout: 30_000,
    });
    if (request.signal.aborted) throw new DOMException("Request aborted", "AbortError");
    return new Response(response.status === 204 ? null : typeof response.data === "string" ? response.data : JSON.stringify(response.data), { status: response.status, headers: response.headers });
  };
}