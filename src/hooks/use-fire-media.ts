import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

type Signal = { description?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit };
type Member = { user_id: string; role: string };

export function shouldOffer(from: Member, to: Member) {
  return from.role !== "viewer" && (to.role === "viewer" || (from.role === "host" && to.role === "guest"));
}

export function useFireMedia(id: string, me: string | undefined, viewer: boolean, enabled: boolean, retry: number) {
  const [streams, setStreams] = useState<Record<string, MediaStream>>({});
  const [error, setError] = useState("");
  const [mic, setMic] = useState(true);
  const [camera, setCamera] = useState(true);
  const local = useRef<MediaStream | null>(null);
  const peers = useRef(new Map<string, RTCPeerConnection>());
  const facing = useRef<"user" | "environment">("user");
  const generation = useRef(0);

  useEffect(() => {
    if (!me || !enabled) return;
    const ownId = me;
    const version = ++generation.current;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let heartbeat: ReturnType<typeof setInterval> | undefined;
    const candidates = new Map<string, RTCIceCandidateInit[]>();
    setError(""); setStreams({});
    const send = async (recipient: string, payload: Signal) => {
      if (cancelled) return;
      const { error: failure } = await supabase.from("fire_signals").insert({
        room_id: id, sender_id: ownId, recipient_id: recipient,
        payload: JSON.parse(JSON.stringify(payload)) as Exclude<Json, null>,
      });
      if (failure && !cancelled) setError("Connection interrupted. Check your internet and rejoin.");
    };
    const connect = (uid: string) => {
      const existing = peers.current.get(uid);
      if (existing) return existing;
      const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun1.l.google.com:19302" }] });
      peers.current.set(uid, pc);
      local.current?.getTracks().forEach((track) => { if (local.current) pc.addTrack(track, local.current); });
      pc.onicecandidate = (event) => { if (event.candidate) void send(uid, { candidate: event.candidate.toJSON() }); };
      pc.ontrack = (event) => {
        const stream = event.streams[0];
        if (stream && !cancelled) setStreams((old) => ({ ...old, [uid]: stream }));
      };
      pc.onconnectionstatechange = () => {
        if (!cancelled && pc.connectionState === "failed") setError("Camera connection failed on this network. Try another connection or rejoin.");
      };
      return pc;
    };
    const poll = async () => {
      try {
        const { data, error: failure } = await supabase.from("fire_members").select("user_id,role").eq("room_id", id).gt("heartbeat_at", new Date(Date.now() - 45_000).toISOString());
        if (cancelled) return;
        if (failure) throw failure;
        const members = data ?? [];
        const own = members.find((member) => member.user_id === ownId);
        if (!own) { setError("This live session ended. Leave and join again."); return; }
        for (const [uid, pc] of peers.current) {
          if (!members.some((member) => member.user_id === uid)) {
            pc.close(); peers.current.delete(uid); candidates.delete(uid);
            setStreams((old) => { const next = { ...old }; delete next[uid]; return next; });
          }
        }
        for (const member of members) {
          if (member.user_id === ownId || peers.current.has(member.user_id) || !shouldOffer(own, member)) continue;
          const pc = connect(member.user_id);
          await pc.setLocalDescription(await pc.createOffer());
          if (pc.localDescription) await send(member.user_id, { description: pc.localDescription.toJSON() });
        }
        const { data: inbox, error: inboxError } = await supabase.from("fire_signals").select("id,sender_id,payload").eq("room_id", id).eq("recipient_id", ownId).order("id").limit(100);
        if (inboxError) throw inboxError;
        for (const row of inbox ?? []) {
          if (cancelled) return;
          if (!members.some((member) => member.user_id === row.sender_id)) continue;
          const signal = row.payload as Signal;
          const pc = connect(row.sender_id);
          if (signal.description) {
            await pc.setRemoteDescription(signal.description);
            for (const ice of candidates.get(row.sender_id) ?? []) await pc.addIceCandidate(ice);
            candidates.delete(row.sender_id);
            if (signal.description.type === "offer") {
              await pc.setLocalDescription(await pc.createAnswer());
              if (pc.localDescription) await send(row.sender_id, { description: pc.localDescription.toJSON() });
            }
          } else if (signal.candidate) {
            if (pc.remoteDescription) await pc.addIceCandidate(signal.candidate);
            else candidates.set(row.sender_id, [...(candidates.get(row.sender_id) ?? []), signal.candidate]);
          }
          await supabase.from("fire_signals").delete().eq("id", row.id);
        }
      } catch { if (!cancelled) setError("Could not connect live video. Leave and rejoin to retry."); }
      if (!cancelled) timer = setTimeout(() => void poll(), 1200);
    };
    const start = async () => {
      try {
        if (!viewer) {
          const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing.current, width: { ideal: 480 }, height: { ideal: 640 }, frameRate: { ideal: 15 } }, audio: true });
          if (cancelled) { media.getTracks().forEach((track) => track.stop()); return; }
          local.current = media; setMic(true); setCamera(true); setStreams({ [ownId]: media });
        }
        heartbeat = setInterval(() => { void supabase.rpc("heartbeat_fire", { _room: id }).then(({ error: failure }) => { if (failure && !cancelled) setError("Your live session expired. Leave and rejoin."); }); }, 10_000);
        void poll();
      } catch { if (!cancelled) setError("Allow camera and microphone access, then leave and rejoin."); }
    };
    void start();
    return () => {
      cancelled = true; clearTimeout(timer); clearInterval(heartbeat);
      if (generation.current === version) generation.current++;
      peers.current.forEach((pc) => pc.close()); peers.current.clear();
      local.current?.getTracks().forEach((track) => track.stop()); local.current = null;
    };
  }, [id, me, viewer, enabled, retry]);

  const flip = async () => {
    const version = generation.current;
    const next = facing.current === "user" ? "environment" : "user";
    try {
      const replacement = await navigator.mediaDevices.getUserMedia({ video: { facingMode: next }, audio: false });
      const track = replacement.getVideoTracks()[0];
      const stream = local.current;
      if (!track || !stream || generation.current !== version) { replacement.getTracks().forEach((t) => t.stop()); return; }
      track.enabled = camera;
      await Promise.all(Array.from(peers.current.values(), async (pc) => { const sender = pc.getSenders().find((s) => s.track?.kind === "video"); if (sender) await sender.replaceTrack(track); }));
      stream.getVideoTracks().forEach((old) => { stream.removeTrack(old); old.stop(); }); stream.addTrack(track);
      facing.current = next;
      if (me) setStreams((old) => ({ ...old, [me]: new MediaStream(stream.getTracks()) }));
    } catch { setError("Couldn't switch cameras. Your current camera is still active."); }
  };
  return {
    streams, error, mic, camera, flip,
    toggleMic: () => { local.current?.getAudioTracks().forEach((track) => { track.enabled = !mic; }); setMic(!mic); },
    toggleCamera: () => { local.current?.getVideoTracks().forEach((track) => { track.enabled = !camera; }); setCamera(!camera); },
  };
}