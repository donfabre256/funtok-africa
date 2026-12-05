export type ProfileSide = "fun" | "chat";
export function profilePhotoUpdate(side: ProfileSide, path: string) {
  return side === "chat" ? { chat_avatar_url: path } : { avatar_url: path };
}
export type FunPostDefaults = { visibility: "public" | "friends" | "private"; comments: boolean; duet: boolean };
export const defaultFunPosts: FunPostDefaults = { visibility: "public", comments: true, duet: true };
export function readFunPosts(me: string): FunPostDefaults {
  try {
    const saved = JSON.parse(localStorage.getItem(`funtok:fun:${me}:post-defaults`) ?? "null") as Partial<FunPostDefaults> | null;
    return { visibility: saved?.visibility === "friends" || saved?.visibility === "private" ? saved.visibility : "public", comments: saved?.comments ?? true, duet: saved?.duet ?? true };
  } catch { return defaultFunPosts; }
}