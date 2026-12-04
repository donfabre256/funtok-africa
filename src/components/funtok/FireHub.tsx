import { useRewardGate } from "@/components/funtok/RewardGate";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import { Flame, Shuffle, Swords, X, SkipForward, Mic, MicOff, Video, VideoOff, SwitchCamera, Flag, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useFireMedia } from "@/hooks/use-fire-media";
import type { Tables } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Avatar } from "./Avatar";
import { GroupLiveHub } from "./GroupLive";
import { CometLoader } from "./CometLoader";

type Room = Tables<"live_rooms">;
type Mini = { id: string; username: string; avatar_url: string | null };

export function FireHub() {
  const reward = useRewardGate();
  const { user } = useAuth();
  const [session, setSession] = useState<{ id: string; viewer: boolean } | null>(null);
  const [joining, setJoining] = useState(false);
  const [live, setLive] = useState<Room[]>([]);
  const [people, setPeople] = useState<Record<string, Mini>>({});
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const { data } = await supabase.from("live_rooms").select("*").eq("status", "live").eq("mode", "battle").gt("started_at", new Date(Date.now() - 180_000).toISOString()).order("started_at", { ascending: false }).limit(20);
      if (cancelled) return;
      const rooms = data ?? []; setLive(rooms);
      const ids = [...new Set(rooms.flatMap((room) => [room.host_id, ...(room.guest_id ? [room.guest_id] : [])]))];
      if (ids.length) {
        const { data: profiles } = await supabase.from("profiles").select("id,username,avatar_url").in("id", ids);
        if (!cancelled) setPeople(Object.fromEntries((profiles ?? []).map((p) => [p.id, p])));
      }
    };
    void load(); const timer = setInterval(() => void load(), 6000);
    return () => { cancelled = true; clearInterval(timer); };
  }, []);
  const join = async (mode: "battle" | "random") => {
    if (!user) { toast("Sign in to go live"); return; }
    if (joining) return;
    setJoining(true);
    try {
      if (!(await reward.request("Go live"))) return;
      const { data, error } = await supabase.rpc("join_live", { _mode: mode });
      if (error || !data) throw error ?? new Error("Couldn't join live");
      setSession({ id: data, viewer: false });
    } catch { toast.error("Couldn't start live. Please try again."); }
    finally { setJoining(false); }
  };
  const watch = async (id: string) => {
    if (!user) { toast("Sign in to watch live"); return; }
    setJoining(true);
    try {
      if (!(await reward.request("Watch live"))) return;
      const { error } = await supabase.rpc("watch_fire", { _room: id });
      if (error) throw error;
      setSession({ id, viewer: true });
    } catch { toast.error("This battle is unavailable. Try another battle."); }
    finally { setJoining(false); }
  };
  if (session && user) return createPortal(<LiveRoom key={session.id} id={session.id} me={user.id} viewer={session.viewer} onLeave={() => setSession(null)} onNext={() => { setSession(null); void join("random"); }} />, document.body);
  return (
    <div className="scrollbar-none h-full overflow-y-auto px-4 pb-8 pt-32">
      {reward.dialog}
      <div className="mb-5 flex items-center gap-2"><Flame className="h-6 w-6 text-primary" /><h2 className="font-display text-2xl font-bold">Fire Live</h2></div>
      <div className="grid grid-cols-2 gap-3">
        <Button disabled={joining} onClick={() => void join("battle")} className="h-auto min-h-32 flex-col items-start whitespace-normal bg-brand p-4 text-left shadow-glow"><Swords /><span className="font-display text-lg font-bold">1v1 Battle</span><span className="text-xs">3-minute battle</span></Button>
        <Button disabled={joining} variant="secondary" onClick={() => void join("random")} className="h-auto min-h-32 flex-col items-start whitespace-normal p-4 text-left"><Shuffle className="text-primary" /><span className="font-display text-lg font-bold">Random Live</span><span className="text-xs text-muted-foreground">Meet someone new</span></Button>
      </div>
      {joining && <div className="flex justify-center py-3"><CometLoader label="Joining live" /></div>}
      <GroupLiveHub me={user?.id} />
      <h3 className="mb-3 mt-8 text-sm font-semibold text-muted-foreground">LIVE BATTLES NOW</h3>
      {!live.length ? <p className="py-6 text-center text-sm text-muted-foreground">No battles live right now.</p> : <div className="space-y-2">{live.map((room) => <Button key={room.id} variant="secondary" disabled={joining} onClick={() => void watch(room.id)} className="h-auto w-full justify-start gap-3 px-3 py-3"><Avatar url={people[room.host_id]?.avatar_url} name={people[room.host_id]?.username} size={36} /><Swords className="text-primary" /><span className="min-w-0 flex-1 truncate text-left">@{people[room.host_id]?.username ?? "Creator"} vs @{room.guest_id ? people[room.guest_id]?.username ?? "Creator" : "Creator"}</span><span className="text-xs text-primary">LIVE</span></Button>)}</div>}
    </div>
  );
}

function LivePanel({ person, stream, mine, cameraOff, sound }: { person: Mini | undefined; stream: MediaStream | undefined; mine: boolean; cameraOff: boolean; sound: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = video.current;
    if (!el || !stream) return;
    el.srcObject = stream;
    void el.play().catch(() => undefined);
    return () => { el.srcObject = null; };
  }, [stream, sound]);
  return <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-card">
    <video aria-label={mine ? "Your live camera" : `Live camera ${person?.username ?? "creator"}`} ref={video} autoPlay playsInline muted={mine || !sound} className={`absolute inset-0 h-full w-full object-cover ${mine ? "-scale-x-100" : ""} ${stream ? "opacity-100" : "opacity-0"}`} />
    {cameraOff ? <div className="absolute inset-0 flex items-center justify-center bg-background"><VideoOff className="h-10 w-10 text-muted-foreground" /></div> : !stream && <div className="flex flex-col items-center gap-3">{person && <Avatar url={person.avatar_url} name={person.username} size={72} />}<CometLoader label={person ? "Connecting live camera" : "Finding a match"} /><span className="text-xs text-muted-foreground">{person ? "Connecting…" : "Finding a match…"}</span></div>}
    {person && <span className="absolute bottom-2 left-2 max-w-[80%] truncate rounded-md bg-overlay px-2 py-1 text-xs">@{person.username}{mine ? " · You" : ""}</span>}
  </div>;
}

function LiveRoom({ id, me, viewer, onLeave, onNext }: { id: string; me: string; viewer: boolean; onLeave: () => void; onNext: () => void }) {
  const [room, setRoom] = useState<Room | null>(null);
  const [people, setPeople] = useState<Record<string, Mini>>({});
  const [now, setNow] = useState(0);
  const [sound, setSound] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState("");
  const [voted, setVoted] = useState(false);
  const media = useFireMedia(id, me, viewer, room?.status !== "ended", 0);
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const { data } = await supabase.from("live_rooms").select("*").eq("id", id).maybeSingle();
      if (cancelled || !data) return;
      setRoom(data);
      const ids = [data.host_id, ...(data.guest_id ? [data.guest_id] : [])];
      const { data: profiles } = await supabase.from("profiles").select("id,username,avatar_url").in("id", ids);
      if (!cancelled) setPeople(Object.fromEntries((profiles ?? []).map((p) => [p.id, p])));
    };
    void load(); const poll = setInterval(() => void load(), 2000); const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => { cancelled = true; clearInterval(poll); clearInterval(tick); void supabase.rpc("leave_live", { _room: id }); };
  }, [id]);
  const leave = async (next = false) => {
    if (busy) return;
    setBusy(true);
    await supabase.rpc("leave_live", { _room: id });
    if (next) onNext(); else onLeave();
  };
  const vote = async (side: "host" | "guest") => {
    if (busy || voted) return;
    setBusy(true);
    const { error } = await supabase.rpc("vote_live", { _room: id, _side: side });
    setBusy(false);
    if (error) toast.error(error.message.includes("already voted") ? "You've already voted in this battle." : "Voting has closed.");
    else { setVoted(true); toast.success("Vote counted!"); }
  };
  const report = async () => {
    if (!reason.trim() || busy) return;
    setBusy(true);
    const { error } = await supabase.from("fire_reports").insert({ room_id: id, reporter_id: me, reason: reason.trim() });
    setBusy(false);
    if (error) toast.error("Couldn't send report. Please try again.");
    else { setReporting(false); setReason(""); toast.success("Report submitted."); }
  };
  const battle = room?.mode === "battle";
  const waiting = !room || room.status === "waiting";
  const ended = room?.status === "ended";
  const left = room?.started_at ? Math.max(0, 180 - Math.floor(((now || Date.now()) - new Date(room.started_at).getTime()) / 1000)) : 180;
  const hostVotes = room?.host_votes ?? 0; const guestVotes = room?.guest_votes ?? 0;
  const winner = hostVotes === guestVotes ? "Draw" : `@${people[hostVotes > guestVotes ? room?.host_id ?? "" : room?.guest_id ?? ""]?.username ?? "Creator"} wins!`;
  return <div className="fixed inset-0 z-50 flex flex-col bg-background">
    <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <span className="rounded-md bg-primary px-2 py-1 text-xs font-bold text-primary-foreground">{waiting ? "WAITING" : ended ? "ENDED" : "LIVE"}{battle && !waiting ? ` · ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : ""}</span>
      <div className="flex gap-1">
        {!viewer && <><Button size="icon" variant="secondary" aria-label="Flip camera" disabled={ended} onClick={() => void media.flip()}><SwitchCamera /></Button><Button size="icon" variant={media.mic ? "secondary" : "destructive"} aria-label={media.mic ? "Mute microphone" : "Unmute microphone"} onClick={media.toggleMic}>{media.mic ? <Mic /> : <MicOff />}</Button><Button size="icon" variant={media.camera ? "secondary" : "destructive"} aria-label={media.camera ? "Turn camera off" : "Turn camera on"} onClick={media.toggleCamera}>{media.camera ? <Video /> : <VideoOff />}</Button></>}
        <Button size="icon" variant="secondary" disabled={busy} aria-label="Leave live" onClick={() => void leave()}><X /></Button>
      </div>
    </div>
    <LivePanel person={room ? people[room.host_id] : undefined} stream={room ? media.streams[room.host_id] : undefined} mine={me === room?.host_id} cameraOff={me === room?.host_id && !media.camera} sound={sound} />
    <LivePanel person={room?.guest_id ? people[room.guest_id] : undefined} stream={room?.guest_id ? media.streams[room.guest_id] : undefined} mine={me === room?.guest_id} cameraOff={me === room?.guest_id && !media.camera} sound={sound} />
    {media.error && <div role="alert" className="absolute inset-x-3 top-16 z-20 rounded-md bg-overlay p-3 text-xs text-foreground">{media.error}</div>}
    <div className="absolute inset-x-0 bottom-0 z-20 space-y-2 bg-scrim px-3 pt-10 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      {battle && !waiting && <><div className="flex justify-between text-sm font-semibold"><span>{hostVotes} 🔥</span><span>🔥 {guestVotes}</span></div>{ended || left === 0 ? <p className="text-center font-display text-lg">{winner}</p> : <div className="grid grid-cols-2 gap-2"><Button disabled={busy || voted} onClick={() => void vote("host")} className="min-w-0 truncate">🔥 Vote host</Button><Button disabled={busy || voted} variant="secondary" onClick={() => void vote("guest")} className="min-w-0 truncate">🔥 Vote guest</Button></div>}</>}
      <div className="flex items-center gap-2">
        <Button variant={sound ? "secondary" : "default"} size="icon" aria-label={sound ? "Mute live sound" : "Enable live sound"} onClick={() => setSound(!sound)}><Volume2 /></Button>
        <Button variant="secondary" size="icon" aria-label="Report live" onClick={() => setReporting(true)}><Flag /></Button>
        {!battle && !viewer && <><Button asChild variant="secondary" className="flex-1"><Link to="/profile/$id" params={{ id: me === room?.host_id ? room?.guest_id ?? me : room?.host_id ?? me }}>Profile</Link></Button><Button disabled={busy} onClick={() => void leave(true)} className="flex-1"><SkipForward />Next</Button></>}
      </div>
    </div>
    {reporting && <div className="absolute inset-0 z-30 flex items-center justify-center bg-overlay px-4"><form onSubmit={(event) => { event.preventDefault(); void report(); }} className="w-full max-w-sm space-y-3 rounded-lg border border-border bg-card p-4"><h3 className="font-semibold">Report live</h3><textarea aria-label="Report reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={1000} required className="min-h-24 w-full rounded-md bg-secondary p-3 text-sm" placeholder="Reason for reporting" /><div className="flex justify-end gap-2"><Button variant="secondary" type="button" onClick={() => setReporting(false)}>Cancel</Button><Button type="submit" disabled={busy || !reason.trim()}>Send report</Button></div></form></div>}
  </div>;
}
