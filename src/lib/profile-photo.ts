import { supabase } from "@/integrations/supabase/client";
export function validateProfilePhoto(file: Pick<File, "type" | "size">) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Choose a JPG, PNG or WebP picture.");
  if (file.size > 5 * 1024 * 1024) throw new Error("Profile pictures must be 5 MB or smaller.");
}
export async function uploadProfilePhoto(userId: string, file: File) {
  validateProfilePhoto(file);
  const path = `${userId}/${crypto.randomUUID()}`;
  const { error } = await supabase.storage.from("avatars").upload(path, file, { contentType: file.type });
  if (error) throw error;
  return `avatars/${path}`;
}
