import { describe, expect, it } from "vitest";
import { matchesChatFilter, shortChatDate } from "./chat-list";
import type { Conversation } from "./chat";

const chat: Conversation = { id: "chat", participants: ["me", "friend"], participantInfo: {}, unread: { me: 2, friend: 8 } };
describe("chat list filters", () => {
  it("shows only my unread conversations in Unread", () => {
    expect(matchesChatFilter(chat, "me", "Unread", new Set())).toBe(true);
    expect(matchesChatFilter({ ...chat, unread: { me: 0, friend: 8 } }, "me", "Unread", new Set())).toBe(false);
  });
  it("keeps direct chats out of Groups", () => {
    expect(matchesChatFilter(chat, "me", "Groups", new Set())).toBe(false);
    expect(matchesChatFilter({ ...chat, participants: ["me", "friend", "third"] }, "me", "Groups", new Set())).toBe(true);
  });
  it("shows seller conversations in Market without classifying the caller as a seller chat", () => {
    expect(matchesChatFilter(chat, "me", "Market", new Set(["friend"]))).toBe(true);
    expect(matchesChatFilter(chat, "me", "Market", new Set(["me"]))).toBe(false);
  });
  it("uses short weekday and calendar dates", () => {
    const now = new Date(2026, 11, 5, 12);
    expect(shortChatDate(new Date(2026, 11, 4, 12).toISOString(), now)).toBe("Fri");
    expect(shortChatDate(new Date(2026, 10, 8, 12).toISOString(), now)).toBe("8 Nov");
    expect(shortChatDate("invalid", now)).toBe("");
  });
});