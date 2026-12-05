import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
export function Avatar({ url, name, size = 40, ring, online, viewable = false }: { url?: string | null | undefined; name?: string | null | undefined; size?: number; ring?: boolean; online?: boolean; viewable?: boolean }) {
  const [open, setOpen] = useState(false);
  const privatePhoto = url?.startsWith("avatars/") ?? false;
  const photo = useQuery({
    queryKey: ["avatar", url], enabled: privatePhoto,
    staleTime: 45 * 60_000,
    queryFn: async () => {
      if (!url) return null;
      const { data, error } = await supabase.storage.from("avatars").createSignedUrl(url.slice(8), 3600);
      if (error) throw error;
      return data?.signedUrl ?? null;
    },
  });
  const image = privatePhoto ? photo.data : url;
  const initial = (name ?? "?").charAt(0).toUpperCase();
  const content = <>
      <span
        style={{ width: size, height: size, fontSize: size * 0.4 }}
        className={`inline-flex items-center justify-center overflow-hidden rounded-full bg-brand font-display font-bold text-accent-foreground ${ring ? "ring-2 ring-foreground" : ""}`}
      >
        <span aria-hidden="true">{initial}</span>
        {image && <AvatarImage key={image} image={image} name={name ?? ""} />}
      </span>
      {online !== undefined && (
        <span
          className={`absolute bottom-0 right-0 rounded-full ring-2 ring-background ${online ? "bg-online" : "bg-muted-foreground/50"}`}
          style={{ width: Math.max(10, size * 0.26), height: Math.max(10, size * 0.26) }}
        />
      )}
  </>;
  return <>
    {viewable ? <Button variant="ghost" aria-label={`View ${name ?? "contact"}'s profile picture`} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(true); }} className="relative shrink-0 rounded-full p-0 hover:bg-transparent" style={{ width: size, height: size }}>{content}</Button> : <span className="relative inline-block shrink-0" style={{ width: size, height: size }}>{content}</span>}
    {viewable && <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-w-sm"><DialogTitle>{name || "Profile picture"}</DialogTitle><DialogDescription className="sr-only">Profile photo</DialogDescription><div className="relative mx-auto flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg bg-brand text-6xl text-primary-foreground">{initial}{image && <AvatarImage key={image} image={image} name={name ?? "Profile picture"} />}</div></DialogContent></Dialog>}
  </>;
}

function AvatarImage({ image, name }: { image: string; name: string }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return <img src={image} alt={name} onLoad={() => setLoaded(true)} onError={() => setFailed(true)} className={`absolute inset-0 h-full w-full rounded-full object-cover ${loaded ? "opacity-100" : "opacity-0"}`} />;
}
