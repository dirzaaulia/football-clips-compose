-- Persist Web/Android FCM token alongside club follows for topic/direct dispatch.
ALTER TABLE public.device_club_follows
    ADD COLUMN IF NOT EXISTS fcm_token TEXT;

CREATE INDEX IF NOT EXISTS idx_device_club_follows_fcm_token
    ON public.device_club_follows (fcm_token)
    WHERE fcm_token IS NOT NULL;
