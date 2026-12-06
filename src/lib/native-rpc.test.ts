import { describe, expect, it, vi } from "vitest";
import { APP_SERVER_ORIGIN, createNativeRpcFetch } from "./native-rpc";

describe("APK server function transport", () => {
  it("provides a readable body when the old WebView Response has no stream", async () => {
    const missingBody = vi.spyOn(Response.prototype, "body", "get").mockReturnValue(null);
    try {
      const response = await createNativeRpcFetch("https://localhost", vi.fn().mockResolvedValue({ status: 200, data: "old-phone-reply", headers: {} }))("https://localhost/_serverFn/test");
      const reader = response.body?.getReader();
      expect(reader).toBeDefined();
      const first = await reader?.read();
      expect(new TextDecoder().decode(first?.value)).toBe("old-phone-reply");
      expect((await reader?.read())?.done).toBe(true);
    } finally { missingBody.mockRestore(); }
  });
  it("forwards generated RPC payloads to the published server unchanged", async () => {
    const native = vi.fn().mockResolvedValue({ status: 200, data: "serialized-result", headers: { "content-type": "application/json" }, url: APP_SERVER_ORIGIN });
    const send = createNativeRpcFetch("https://localhost", native);
    const response = await send("https://localhost/_serverFn/test?x=1", { method: "POST", headers: { Authorization: "Bearer test-session", "content-type": "application/json" }, body: "serialized-input" });
    expect(native).toHaveBeenCalledWith(expect.objectContaining({ url: `${APP_SERVER_ORIGIN}/_serverFn/test?x=1`, method: "POST", data: "serialized-input", headers: expect.objectContaining({ authorization: "Bearer test-session", Origin: APP_SERVER_ORIGIN }) }));
    expect(await response.text()).toBe("serialized-result");
  });
  it("does not forward unrelated requests or their headers to the app server", async () => {
    const native = vi.fn();
    const browserFetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("asset"));
    try {
      await createNativeRpcFetch("https://localhost", native)("https://example.com/video.mp4");
      expect(native).not.toHaveBeenCalled();
      expect(browserFetch).toHaveBeenCalledWith("https://example.com/video.mp4", undefined);
    } finally { browserFetch.mockRestore(); }
  });
});