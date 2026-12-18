-- +goose Up
-- 1. Registry tables are never written by the public API role.
REVOKE INSERT, UPDATE, DELETE ON public.channel_assignments, public.official_channels,
    public.official_videos, public.team_aliases FROM web_anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE INSERT, UPDATE, DELETE ON TABLES FROM web_anon;

-- 2. Verdict, Short flag and duration live with the video, so each video is judged and probed once.
ALTER TABLE public.official_videos
    ADD COLUMN IF NOT EXISTS duration_seconds    integer,
    ADD COLUMN IF NOT EXISTS is_short            boolean,
    ADD COLUMN IF NOT EXISTS verdict_kind        text,
    ADD COLUMN IF NOT EXISTS goals_shown         integer,
    ADD COLUMN IF NOT EXISTS verdict_confidence  real,
    ADD COLUMN IF NOT EXISTS verdict_model       text,
    ADD COLUMN IF NOT EXISTS verdict_at          timestamptz;

-- 3. One row per video linked to a match. It is kept in step with the legacy columns of matches by a trigger.
CREATE TABLE IF NOT EXISTS public.match_videos (
    match_id          bigint      NOT NULL REFERENCES public.matches (id) ON DELETE CASCADE,
    video_id          text        NOT NULL,
    role              text        NOT NULL CHECK (role IN ('PRIMARY', 'BACKUP', 'ALTERNATE')),
    rank              integer     NOT NULL,
    source            text,
    channel_title     text,
    embeddable        boolean     NOT NULL DEFAULT true,
    duration_seconds  integer,
    allowed_countries text[]      NOT NULL DEFAULT '{}',
    blocked_countries text[]      NOT NULL DEFAULT '{}',
    watchability_pct  real,
    linked_at         timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (match_id, video_id)
);
CREATE INDEX IF NOT EXISTS idx_match_videos_video ON public.match_videos (video_id);
CREATE INDEX IF NOT EXISTS idx_match_videos_allowed ON public.match_videos USING gin (allowed_countries);

-- 4. One row per match: where the highlight search stands, and the evidence behind "nothing exists".
CREATE TABLE IF NOT EXISTS public.match_highlight_state (
    match_id         bigint PRIMARY KEY REFERENCES public.matches (id) ON DELETE CASCADE,
    status           text   NOT NULL CHECK (status IN ('MET', 'PARTIAL', 'NONE_AFTER_SEARCH', 'PENDING')),
    coverage_pct     real,
    last_searched_at timestamptz,
    search_count     integer NOT NULL DEFAULT 0,
    next_check_at    timestamptz,
    evidence         jsonb   NOT NULL DEFAULT '{}'::jsonb,
    audited_at       timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.match_videos, public.match_highlight_state TO web_anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.match_videos, public.match_highlight_state TO fc_operations;

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.region_list(p_reg jsonb, p_key text) RETURNS text[]
LANGUAGE sql IMMUTABLE AS $$
    SELECT COALESCE(array_agg(upper(x)), '{}')
    FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(p_reg -> p_key) = 'array' THEN p_reg -> p_key ELSE '[]'::jsonb END) x
$$;
-- +goose StatementEnd

-- Rebuilds the rows of one match from primary, backup and the highlight_videos entries (season >= active only).
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.sync_match_videos(p_match_id bigint) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
    m record;
BEGIN
    SELECT id, season, highlight_video_id, backup_highlight_video_id, youtube_region_info, backup_youtube_region_info,
           highlight_videos INTO m FROM public.matches WHERE id = p_match_id;
    IF NOT FOUND OR m.season < public.active_season() THEN
        RETURN;
    END IF;
    CREATE TEMP TABLE IF NOT EXISTS _mv_want (LIKE public.match_videos INCLUDING DEFAULTS) ON COMMIT DROP;
    TRUNCATE _mv_want;
    INSERT INTO _mv_want (match_id, video_id, role, rank, embeddable, duration_seconds, allowed_countries,
                          blocked_countries, watchability_pct)
    SELECT m.id, m.highlight_video_id, 'PRIMARY', 0, COALESCE((m.youtube_region_info ->> 'embeddable')::boolean, true),
           (m.youtube_region_info ->> 'duration_seconds')::int, public.region_list(m.youtube_region_info, 'allowed'),
           public.region_list(m.youtube_region_info, 'blocked'), (m.youtube_region_info ->> 'watchability_pct')::real
    WHERE COALESCE(m.highlight_video_id, '') <> '';
    INSERT INTO _mv_want (match_id, video_id, role, rank, embeddable, duration_seconds, allowed_countries,
                          blocked_countries, watchability_pct)
    SELECT m.id, m.backup_highlight_video_id, 'BACKUP', 1,
           COALESCE((m.backup_youtube_region_info ->> 'embeddable')::boolean, true),
           (m.backup_youtube_region_info ->> 'duration_seconds')::int,
           public.region_list(m.backup_youtube_region_info, 'allowed'),
           public.region_list(m.backup_youtube_region_info, 'blocked'),
           (m.backup_youtube_region_info ->> 'watchability_pct')::real
    WHERE COALESCE(m.backup_highlight_video_id, '') <> '' AND m.backup_highlight_video_id IS DISTINCT FROM m.highlight_video_id;
    IF jsonb_typeof(m.highlight_videos) = 'array' THEN
        INSERT INTO _mv_want (match_id, video_id, role, rank, source, channel_title, embeddable, duration_seconds,
                              allowed_countries, blocked_countries, watchability_pct)
        SELECT m.id, e ->> 'video_id', 'ALTERNATE', 1 + o::int, e ->> 'source', e ->> 'channel',
               COALESCE((COALESCE(e -> 'youtube_region_info', e) ->> 'embeddable')::boolean, true),
               COALESCE((e -> 'youtube_region_info' ->> 'duration_seconds'), e ->> 'duration')::int,
               public.region_list(COALESCE(e -> 'youtube_region_info', e), 'allowed'),
               public.region_list(COALESCE(e -> 'youtube_region_info', e), 'blocked'),
               (COALESCE(e -> 'youtube_region_info', e) ->> 'watchability_pct')::real
        FROM jsonb_array_elements(m.highlight_videos) WITH ORDINALITY AS t (e, o)
        WHERE COALESCE(e ->> 'video_id', '') <> ''
          AND e ->> 'video_id' NOT IN (SELECT video_id FROM _mv_want)
        ON CONFLICT DO NOTHING;
    END IF;
    DELETE FROM public.match_videos mv WHERE mv.match_id = m.id AND mv.video_id NOT IN (SELECT video_id FROM _mv_want);
    INSERT INTO public.match_videos AS mv (match_id, video_id, role, rank, source, channel_title, embeddable,
                                           duration_seconds, allowed_countries, blocked_countries, watchability_pct)
    SELECT DISTINCT ON (video_id) match_id, video_id, role, rank, source, channel_title, embeddable, duration_seconds,
           allowed_countries, blocked_countries, watchability_pct FROM _mv_want ORDER BY video_id, rank
    ON CONFLICT (match_id, video_id) DO UPDATE SET role = EXCLUDED.role, rank = EXCLUDED.rank,
        embeddable = EXCLUDED.embeddable, duration_seconds = EXCLUDED.duration_seconds,
        allowed_countries = EXCLUDED.allowed_countries, blocked_countries = EXCLUDED.blocked_countries,
        watchability_pct = EXCLUDED.watchability_pct, source = COALESCE(EXCLUDED.source, mv.source),
        channel_title = COALESCE(EXCLUDED.channel_title, mv.channel_title);
END;
$$;
-- +goose StatementEnd

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.trg_sync_match_videos() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    PERFORM public.sync_match_videos(NEW.id);
    RETURN NULL;
END;
$$;
-- +goose StatementEnd

DROP TRIGGER IF EXISTS trg_match_videos_sync ON public.matches;
CREATE TRIGGER trg_match_videos_sync
    AFTER INSERT OR UPDATE OF highlight_video_id, backup_highlight_video_id, highlight_videos,
        youtube_region_info, backup_youtube_region_info ON public.matches
    FOR EACH ROW EXECUTE FUNCTION public.trg_sync_match_videos();

-- Playable in a country: an allow list must contain it; otherwise the block list must not.
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.video_playable_in(p_allowed text[], p_blocked text[], p_country text) RETURNS boolean
LANGUAGE sql IMMUTABLE AS $$
    SELECT COALESCE(p_country, '') = ''
        OR CASE WHEN cardinality(p_allowed) > 0 THEN upper(p_country) = ANY (p_allowed)
                ELSE NOT (upper(p_country) = ANY (p_blocked)) END
$$;
-- +goose StatementEnd

-- One playable video per match for a country: embeddable first, then rank. Matches with no playable video are absent.
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.resolve_matches_playback(p_ids bigint[], p_country text DEFAULT NULL)
RETURNS TABLE (match_id bigint, video_id text, playback_mode text)
LANGUAGE sql STABLE AS $$
    SELECT DISTINCT ON (mv.match_id) mv.match_id, mv.video_id,
           CASE WHEN mv.embeddable THEN 'embed' ELSE 'external' END
    FROM public.match_videos mv
    WHERE mv.match_id = ANY (p_ids)
      AND public.video_playable_in(mv.allowed_countries, mv.blocked_countries, p_country)
    ORDER BY mv.match_id, mv.embeddable DESC, mv.rank
$$;
-- +goose StatementEnd

GRANT EXECUTE ON FUNCTION public.resolve_matches_playback(bigint[], text) TO web_anon;

-- Backfill the active season.
SELECT public.sync_match_videos(id) FROM public.matches WHERE season >= public.active_season();

-- +goose Down
DROP TRIGGER IF EXISTS trg_match_videos_sync ON public.matches;
DROP FUNCTION IF EXISTS public.resolve_matches_playback(bigint[], text);
DROP FUNCTION IF EXISTS public.video_playable_in(text[], text[], text);
DROP FUNCTION IF EXISTS public.trg_sync_match_videos();
DROP FUNCTION IF EXISTS public.sync_match_videos(bigint);
DROP FUNCTION IF EXISTS public.region_list(jsonb, text);
DROP TABLE IF EXISTS public.match_highlight_state;
DROP TABLE IF EXISTS public.match_videos;
ALTER TABLE public.official_videos
    DROP COLUMN IF EXISTS duration_seconds, DROP COLUMN IF EXISTS is_short, DROP COLUMN IF EXISTS verdict_kind,
    DROP COLUMN IF EXISTS goals_shown, DROP COLUMN IF EXISTS verdict_confidence, DROP COLUMN IF EXISTS verdict_model,
    DROP COLUMN IF EXISTS verdict_at;
