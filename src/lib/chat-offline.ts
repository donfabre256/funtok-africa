import type { Conversation, Message } from "./chat";

export type QueuedMessage = Message & { conversationId: string; status: "pending" | "failed"; error?: string };
const prefix = (me: string) => `funtok:chat:${me}:`;
export function readChatCache<T>(me: string, key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(prefix(me) + key) ?? "null") as T ?? fallback; }
  catch { return fallback; }
}
export function writeChatCache<T>(me: string, key: string, value: T) {
  localStorage.setItem(prefix(me) + key, JSON.stringify(value));
}
export function chatChanged() { window.dispatchEvent(new Event("funtok-chat-cache")); }
export function outbox(me: string) { return readChatCache<QueuedMessage[]>(me, "outbox", []); }
export function enqueue(me: string, message: QueuedMessage) {
  if (message.senderId !== me) throw new Error("Message account does not match.");
  writeChatCache(me, "outbox", [...outbox(me).filter((m) => m.id !== message.id), message]);
  chatChanged();
}
export function removeQueued(me: string, id: string) {
  writeChatCache(me, "outbox", outbox(me).filter((m) => m.id !== id));
  chatChanged();
}
export function mergeMessages(saved: Message[], pending: QueuedMessage[], cid: string): Message[] {
  const map = new Map(saved.map((m) => [m.id, m]));
  for (const m of pending) if (m.conversationId === cid && !map.has(m.id)) map.set(m.id, { ...m, delivery: m.status, deliveryError: m.error ?? "" });
  return [...map.values()].sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? ""));
}
export function cachedConversations(me: string): Conversation[] {
  const read = readChatCache<Record<string, string>>(me, "read", {});
  return readChatCache<Conversation[]>(me, "conversations", []).map((c) => {
    const readAt = read[c.id];
    const pending = outbox(me).filter((m) => m.conversationId === c.id).at(-1);
    return { ...c, ...(pending ? { lastMessage: pending.text || "Message waiting to send", lastAt: pending.createdAt ?? c.lastAt ?? "" } : {}),
      ...(readAt && readAt >= (c.lastAt ?? "") ? { unread: { ...c.unread, [me]: 0 } } : {}) };
  }).sort((a, b) => (b.lastAt ?? "").localeCompare(a.lastAt ?? ""));
}
export function hideMessage(me: string, cid: string, id: string) {
  const ids = readChatCache<string[]>(me, `hidden:${cid}`, []);
  writeChatCache(me, `hidden:${cid}`, [...new Set([...ids, id])]);
  removeQueued(me, id);
}