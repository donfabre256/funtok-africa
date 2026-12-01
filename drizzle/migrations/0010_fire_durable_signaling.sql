CREATE TABLE public.fire_members (
 room_id uuid NOT NULL REFERENCES public.live_rooms(id) ON DELETE CASCADE,
 user_id uuid NOT NULL,
 role text NOT NULL CHECK (role IN ('host','guest','viewer')),
 heartbeat_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (room_id,user_id)
);
GRANT SELECT ON public.fire_members TO authenticated;
GRANT ALL ON public.fire_members TO service_role;
ALTER TABLE public.fire_members ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.is_fire_member(_room uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT EXISTS (SELECT 1 FROM public.fire_members m JOIN public.live_rooms r ON r.id=m.room_id WHERE m.room_id=_room AND m.user_id=auth.uid() AND m.heartbeat_at > now()-interval '45 seconds' AND r.status <> 'ended');
$$;
REVOKE ALL ON FUNCTION public.is_fire_member(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_fire_member(uuid) TO authenticated;
CREATE POLICY "members see their live room" ON public.fire_members FOR SELECT TO authenticated USING (public.is_fire_member(room_id));
CREATE TABLE public.fire_signals (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 room_id uuid NOT NULL REFERENCES public.live_rooms(id) ON DELETE CASCADE,
 sender_id uuid NOT NULL,
 recipient_id uuid NOT NULL,
 payload jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON public.fire_signals TO authenticated;
GRANT ALL ON public.fire_signals TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.fire_signals_id_seq TO authenticated, service_role;
ALTER TABLE public.fire_signals ENABLE ROW LEVEL SECURITY;
CREATE INDEX fire_signals_inbox ON public.fire_signals(room_id,recipient_id,id);
CREATE POLICY "recipient reads live signals" ON public.fire_signals FOR SELECT TO authenticated USING (recipient_id=auth.uid() AND public.is_fire_member(room_id));
CREATE POLICY "recipient consumes live signals" ON public.fire_signals FOR DELETE TO authenticated USING (recipient_id=auth.uid());
CREATE POLICY "members send scoped live signals" ON public.fire_signals FOR INSERT TO authenticated WITH CHECK (
 sender_id=auth.uid() AND sender_id<>recipient_id AND public.is_fire_member(room_id) AND octet_length(payload::text)<65536 AND
 EXISTS (SELECT 1 FROM public.fire_members a JOIN public.fire_members b ON b.room_id=a.room_id WHERE a.room_id=fire_signals.room_id AND a.user_id=auth.uid() AND b.user_id=fire_signals.recipient_id AND b.heartbeat_at>now()-interval '45 seconds' AND (a.role<>'viewer' OR b.role<>'viewer'))
);
CREATE TABLE public.fire_votes (
 room_id uuid NOT NULL REFERENCES public.live_rooms(id) ON DELETE CASCADE,
 user_id uuid NOT NULL,
 side text NOT NULL CHECK (side IN ('host','guest')),
 PRIMARY KEY(room_id,user_id)
);
GRANT SELECT ON public.fire_votes TO authenticated;
GRANT ALL ON public.fire_votes TO service_role;
ALTER TABLE public.fire_votes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read own battle vote" ON public.fire_votes FOR SELECT TO authenticated USING (user_id=auth.uid());
CREATE TABLE public.fire_reports (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 room_id uuid NOT NULL REFERENCES public.live_rooms(id),
 reporter_id uuid NOT NULL,
 reason text NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 1000),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.fire_reports TO authenticated;
GRANT ALL ON public.fire_reports TO service_role;
ALTER TABLE public.fire_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "submit live report" ON public.fire_reports FOR INSERT TO authenticated WITH CHECK (reporter_id=auth.uid() AND public.is_fire_member(room_id));
CREATE POLICY "read own live reports" ON public.fire_reports FOR SELECT TO authenticated USING (reporter_id=auth.uid());
CREATE OR REPLACE FUNCTION public.join_live(_mode text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE me uuid := auth.uid(); rid uuid;
BEGIN
 IF me IS NULL THEN RAISE EXCEPTION 'Sign in to go live'; END IF;
 IF _mode NOT IN ('battle','random') OR _mode IS NULL THEN RAISE EXCEPTION 'Invalid live mode'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(me::text,0));
 UPDATE public.live_rooms SET status='ended' WHERE status<>'ended' AND (host_id=me OR guest_id=me);
 UPDATE public.live_rooms r SET status='ended' WHERE r.status<>'ended' AND (NOT EXISTS (SELECT 1 FROM public.fire_members m WHERE m.room_id=r.id AND m.user_id=r.host_id AND m.heartbeat_at>now()-interval '45 seconds') OR (r.status='live' AND NOT EXISTS (SELECT 1 FROM public.fire_members m WHERE m.room_id=r.id AND m.user_id=r.guest_id AND m.heartbeat_at>now()-interval '45 seconds')));
 SELECT r.id INTO rid FROM public.live_rooms r WHERE r.mode=_mode AND r.status='waiting' AND r.host_id<>me AND EXISTS (SELECT 1 FROM public.fire_members m WHERE m.room_id=r.id AND m.user_id=r.host_id AND m.heartbeat_at>now()-interval '45 seconds') ORDER BY r.created_at LIMIT 1 FOR UPDATE SKIP LOCKED;
 IF rid IS NULL THEN
  INSERT INTO public.live_rooms(mode,host_id) VALUES (_mode,me) RETURNING id INTO rid;
  INSERT INTO public.fire_members(room_id,user_id,role) VALUES(rid,me,'host');
 ELSE
  UPDATE public.live_rooms SET guest_id=me,status='live',started_at=now() WHERE id=rid;
  INSERT INTO public.fire_members(room_id,user_id,role) VALUES(rid,me,'guest');
 END IF;
 DELETE FROM public.fire_signals WHERE created_at<now()-interval '5 minutes';
 RETURN rid;
END $$;
CREATE FUNCTION public.watch_fire(_room uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to watch live'; END IF;
 PERFORM 1 FROM public.live_rooms WHERE id=_room AND status='live' AND mode='battle' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'This battle has ended'; END IF;
 IF (SELECT count(*) FROM public.fire_members WHERE room_id=_room AND role='viewer' AND heartbeat_at>now()-interval '45 seconds')>=20 AND NOT public.is_fire_member(_room) THEN RAISE EXCEPTION 'This battle audience is full'; END IF;
 INSERT INTO public.fire_members(room_id,user_id,role) VALUES(_room,auth.uid(),'viewer') ON CONFLICT(room_id,user_id) DO UPDATE SET heartbeat_at=now();
END $$;
CREATE FUNCTION public.heartbeat_fire(_room uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 UPDATE public.fire_members SET heartbeat_at=now() WHERE room_id=_room AND user_id=auth.uid() AND heartbeat_at>now()-interval '45 seconds';
 IF NOT FOUND THEN RAISE EXCEPTION 'Your live session expired. Rejoin to continue.'; END IF;
 UPDATE public.live_rooms r SET status='ended' WHERE r.id=_room AND r.status<>'ended' AND (NOT EXISTS (SELECT 1 FROM public.fire_members m WHERE m.room_id=r.id AND m.user_id=r.host_id AND m.heartbeat_at>now()-interval '45 seconds') OR (r.status='live' AND NOT EXISTS (SELECT 1 FROM public.fire_members m WHERE m.room_id=r.id AND m.user_id=r.guest_id AND m.heartbeat_at>now()-interval '45 seconds')) OR (r.mode='battle' AND r.started_at<=now()-interval '180 seconds'));
END $$;
CREATE OR REPLACE FUNCTION public.leave_live(_room uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 UPDATE public.live_rooms SET status='ended' WHERE id=_room AND (host_id=auth.uid() OR guest_id=auth.uid());
 DELETE FROM public.fire_members WHERE room_id=_room AND user_id=auth.uid();
 DELETE FROM public.fire_signals WHERE room_id=_room AND (sender_id=auth.uid() OR recipient_id=auth.uid());
END $$;
CREATE OR REPLACE FUNCTION public.vote_live(_room uuid,_side text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to vote'; END IF;
 IF _side NOT IN ('host','guest') OR _side IS NULL THEN RAISE EXCEPTION 'Invalid battle side'; END IF;
 PERFORM 1 FROM public.live_rooms WHERE id=_room AND mode='battle' AND status='live' AND started_at>now()-interval '180 seconds' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Voting is closed'; END IF;
 INSERT INTO public.fire_votes(room_id,user_id,side) VALUES(_room,auth.uid(),_side) ON CONFLICT DO NOTHING;
 IF NOT FOUND THEN RAISE EXCEPTION 'You have already voted in this battle'; END IF;
 UPDATE public.live_rooms SET host_votes=host_votes+CASE WHEN _side='host' THEN 1 ELSE 0 END, guest_votes=guest_votes+CASE WHEN _side='guest' THEN 1 ELSE 0 END WHERE id=_room;
END $$;
REVOKE ALL ON FUNCTION public.join_live(text),public.leave_live(uuid),public.vote_live(uuid,text),public.watch_fire(uuid),public.heartbeat_fire(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.join_live(text),public.leave_live(uuid),public.vote_live(uuid,text),public.watch_fire(uuid),public.heartbeat_fire(uuid) TO authenticated;