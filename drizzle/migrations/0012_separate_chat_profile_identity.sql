ALTER TABLE public.profiles ADD COLUMN chat_avatar_url text;
ALTER TABLE public.profiles ADD COLUMN chat_display_name text;
ALTER TABLE public.profiles ADD COLUMN chat_bio text;
UPDATE public.profiles SET chat_avatar_url = avatar_url, chat_display_name = COALESCE(display_name, username), chat_bio = bio;
COMMENT ON COLUMN public.profiles.chat_avatar_url IS 'Independent Chat profile photo; avatar_url remains the Fun profile photo.';