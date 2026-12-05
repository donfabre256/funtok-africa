import type { Conversation } from "./chat";

export type ChatFilter = "All" | "Unread" | "Groups" | "Market";

export function matchesChatFilter(conversation: Conversation, me: string, filter: ChatFilter, marketSellers: ReadonlySet<string>) {
  if (filter === "Unread") return (conversation.unread?.[me] ?? 0) > 0;
  if (filter === "Groups") return conversation.participants.length > 2;
  if (filter === "Market") return conversation.participants.some((id) => id !== me && marketSellers.has(id));
  return true;
}

export function shortChatDate(timestamp: string | undefined, now = new Date()) {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) return "";
  if (date.toDateString() === now.toDateString()) return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  if (start.getTime() - day.getTime() >= 0 && start.getTime() - day.getTime() < 6 * 86400000) return date.toLocaleDateString("en-GB", { weekday: "short" });
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(date.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}) });
}