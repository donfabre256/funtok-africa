import { beforeEach, describe, expect, it } from "vitest";
import { cachedConversations, enqueue, hideMessage, mergeMessages, outbox, readChatCache, removeQueued, writeChatCache, type QueuedMessage } from "./chat-offline";
const queued: QueuedMessage = { id: "unique-id", senderId: "me", conversationId: "chat", text: "Hello offline", createdAt: "2026-12-05T06:43:00Z", status: "pending" };
beforeEach(() => localStorage.clear());
describe("offline chats", () => {
  it("keeps history and queued messages scoped to the signed-in account", () => {
    enqueue("me", queued);
    expect(outbox("other")).toEqual([]);
    expect(outbox("me")[0]?.text).toBe("Hello offline");
    expect(() => enqueue("other", queued)).toThrow();
  });
  it("retains one copy of a message after reconnection", () => {
    enqueue("me", queued); enqueue("me", queued);
    expect(outbox("me")).toHaveLength(1);
    expect(mergeMessages([{ ...queued }], outbox("me"), "chat")).toHaveLength(1);
    removeQueued("me", queued.id);
    expect(outbox("me")).toHaveLength(0);
  });
  it("shows offline sends as pending and excludes other threads", () => {
    expect(mergeMessages([], [queued], "chat")[0]?.delivery).toBe("pending");
    expect(mergeMessages([], [queued], "other-chat")).toEqual([]);
  });
  it("keeps locally read chats unread-free while offline", () => {
    writeChatCache("me", "conversations", [{ id: "chat", participants: ["me", "friend"], participantInfo: {}, unread: { me: 3 }, lastAt: "2026-12-05T06:42:00Z" }]);
    writeChatCache("me", "read", { chat: "2026-12-05T06:43:00Z" });
    expect(cachedConversations("me")[0]?.unread?.["me"]).toBe(0);
  });
  it("deleting a waiting message cancels sending and only hides it for this account", () => {
    enqueue("me", queued); hideMessage("me", "chat", queued.id);
    expect(outbox("me")).toEqual([]);
    expect(readChatCache("me", "hidden:chat", [])).toEqual(["unique-id"]);
    expect(readChatCache("other", "hidden:chat", [])).toEqual([]);
  });
});