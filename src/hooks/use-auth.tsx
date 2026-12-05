import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { listenConversations, type Conversation, type PersonInfo } from "@/lib/chat";
import { readChatCache, writeChatCache } from "@/lib/chat-offline";
import type { Tables } from "@/integrations/supabase/types";

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setUser(data.session?.user ?? null); setReady(true); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setUser(s?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  const profile = useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user,
    queryFn: async () => {
      if (!user) return null;
      const cached = readChatCache<Tables<"profiles"> | null>(user.id, "profile", null);
      if (!navigator.onLine && cached) return cached;
      const { data, error } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
      if (error) { if (cached) return cached; throw error; }
      if (data) writeChatCache(user.id, "profile", data);
      return data;
    },
  });
  return { user, ready, profile: profile.data ?? null };
}

export const toPerson = (p: { username: string; chat_display_name: string | null; chat_avatar_url: string | null }): PersonInfo => ({
  username: p.username, displayName: p.chat_display_name ?? p.username, avatarUrl: p.chat_avatar_url,
});

export function useConversations(me: string | undefined) {
  const [state, setState] = useState<{ owner: string; list: Conversation[] }>({ owner: "", list: [] });
  const list = state.owner === me ? state.list : [];
  useEffect(() => { if (!me) return; return listenConversations(me, (list) => setState({ owner: me, list })); }, [me]);
  // Clear the badge instantly when a chat is opened, before the server confirms
  useEffect(() => {
    if (!me) return;
    const onRead = (e: Event) => {
      const cid = (e as CustomEvent<string>).detail;
      setState((state) => ({ ...state, list: state.list.map((c) => (c.id === cid ? { ...c, unread: { ...(c.unread ?? {}), [me]: 0 } } : c)) }));
    };
    window.addEventListener("funtok-read", onRead);
    return () => window.removeEventListener("funtok-read", onRead);
  }, [me]);
  const unread = me ? list.reduce((n, c) => n + (c.unread?.[me] ?? 0), 0) : 0;
  return { conversations: list, unread };
}
