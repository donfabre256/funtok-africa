import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Camera } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { uploadProfilePhoto } from "@/lib/profile-photo";

/** Both sides save the same account photo directly from the native file picker. */
export function ProfilePhotoButton({ userId, compact = false }: { userId: string; compact?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const qc = useQueryClient();
  const save = async (file: File) => {
    if (saving) return;
    setSaving(true);
    try {
      const avatar_url = await uploadProfilePhoto(userId, file);
      const { error } = await supabase.from("profiles").update({ avatar_url }).eq("id", userId).select("id").single();
      if (error) throw error;
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["profile", userId] }),
        qc.invalidateQueries({ queryKey: ["feed"] }),
      ]);
      toast.success("Profile picture updated!");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't save your profile picture. Please try again.");
    } finally {
      setSaving(false);
    }
  };
  return <>
    <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Upload profile picture" className="hidden" disabled={saving} onChange={(event) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (file) void save(file);
    }} />
    <Button type="button" size="icon" title={saving ? "Saving picture…" : "Change profile picture"} aria-label="Change profile picture" aria-busy={saving} disabled={saving} onClick={() => input.current?.click()} className={`absolute bottom-0 right-0 rounded-full shadow-md ${compact ? "h-6 w-6" : "h-9 w-9"}`}>
      <Camera className={compact ? "h-3 w-3" : "h-4 w-4"} />
    </Button>
  </>;
}