-- +goose Up
-- Baseline idempotent schema for FootballClips PostgreSQL 16 (Oracle Always Free Node).
-- Safe to run on both fresh ephemeral containers (L2 CI) and existing production instances.

-- +goose StatementBegin
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'web_anon') THEN
        CREATE ROLE web_anon NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'fc_operations') THEN
        CREATE ROLE fc_operations NOLOGIN;
    END IF;
END $$;
-- +goose StatementEnd

CREATE TABLE IF NOT EXISTS public.competitions (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    short_name TEXT NOT NULL,
    country_code TEXT,
    emblem_url TEXT,
    emblem_dark_url TEXT,
    league_id INT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    display_order INT NOT NULL DEFAULT 99,
    type TEXT NOT NULL DEFAULT 'league',
    slug TEXT NOT NULL DEFAULT '',
    youtube_handle TEXT,
    youtube_channel_id TEXT,
    backup_channel_handle TEXT,
    backup_channel_handles TEXT[] NOT NULL DEFAULT '{}',
    backup_channel_ids TEXT[] NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_competitions_active ON public.competitions (is_active, display_order);

CREATE TABLE IF NOT EXISTS public.supported_clubs (
    id TEXT PRIMARY KEY,
    team_id INT UNIQUE,
    name TEXT NOT NULL,
    short_name TEXT,
    competition_code TEXT NOT NULL,
    competition_name TEXT NOT NULL,
    competition_codes TEXT[] NOT NULL DEFAULT '{}',
    crest_url TEXT,
    aliases TEXT[] NOT NULL DEFAULT '{}',
    youtube_handle TEXT,
    youtube_channel_id TEXT,
    backup_channel_handle TEXT,
    channel_tier INT NOT NULL DEFAULT 1,
    team_type VARCHAR(20) NOT NULL DEFAULT 'club' CHECK (team_type IN ('club', 'national_team')),
    last_shorts_check TIMESTAMPTZ,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_supported_clubs_comp ON public.supported_clubs (competition_code, is_active);
CREATE INDEX IF NOT EXISTS idx_supported_clubs_team_type ON public.supported_clubs (team_type, is_active);

CREATE TABLE IF NOT EXISTS public.matches (
    id BIGINT PRIMARY KEY,
    competition_id TEXT NOT NULL,
    competition_name TEXT NOT NULL DEFAULT '',
    utc_date TIMESTAMPTZ NOT NULL,
    status TEXT NOT NULL DEFAULT 'SCHEDULED',
    matchday INT,
    stage TEXT,
    home_team_id BIGINT,
    home_team_name TEXT NOT NULL,
    home_team_crest TEXT,
    away_team_id BIGINT,
    away_team_name TEXT NOT NULL,
    away_team_crest TEXT,
    home_score INT,
    away_score INT,
    home_penalties INT,
    away_penalties INT,
    season INT NOT NULL DEFAULT 2026,
    display_clock TEXT,
    round_name TEXT,
    provider TEXT NOT NULL DEFAULT 'espn',
    highlight_video_id TEXT,
    backup_highlight_video_id VARCHAR(50),
    last_youtube_check TIMESTAMPTZ,
    youtube_region_info JSONB,
    backup_youtube_region_info JSONB,
    highlight_videos JSONB NOT NULL DEFAULT '[]'::jsonb,
    viewer_availability TEXT,
    playback_mode TEXT,
    availability_verified BOOLEAN,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_matches_comp_date ON public.matches (competition_id, utc_date DESC);
CREATE INDEX IF NOT EXISTS idx_matches_status_date ON public.matches (status, utc_date DESC);
CREATE INDEX IF NOT EXISTS idx_matches_season_date ON public.matches (season, utc_date DESC);
CREATE INDEX IF NOT EXISTS idx_matches_highlight_videos ON public.matches USING gin (highlight_videos);

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.protect_archive_matches_fn()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF OLD.season IS NOT NULL AND OLD.season < 2026 THEN
        RETURN NULL;
    END IF;
    RETURN OLD;
END;
$$;
-- +goose StatementEnd

DROP TRIGGER IF EXISTS protect_archive_matches ON public.matches;
CREATE TRIGGER protect_archive_matches
    BEFORE DELETE ON public.matches
    FOR EACH ROW
    EXECUTE FUNCTION public.protect_archive_matches_fn();

CREATE TABLE IF NOT EXISTS public.standings (
    id TEXT PRIMARY KEY,
    competition_code TEXT NOT NULL,
    competition_name TEXT,
    season INT NOT NULL DEFAULT 2026,
    position INT NOT NULL,
    team_id INT NOT NULL,
    team_name TEXT NOT NULL,
    team_short_name TEXT,
    crest_url TEXT,
    played_games INT NOT NULL DEFAULT 0,
    won INT NOT NULL DEFAULT 0,
    draw INT NOT NULL DEFAULT 0,
    lost INT NOT NULL DEFAULT 0,
    points INT NOT NULL DEFAULT 0,
    goals_for INT NOT NULL DEFAULT 0,
    goals_against INT NOT NULL DEFAULT 0,
    goal_difference INT NOT NULL DEFAULT 0,
    form TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_standings_comp_pos ON public.standings (competition_code, position ASC);

CREATE TABLE IF NOT EXISTS public.football_shorts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    youtube_video_id VARCHAR(11) UNIQUE NOT NULL,
    title TEXT NOT NULL,
    channel_id VARCHAR(32) NOT NULL,
    channel_name VARCHAR(100) NOT NULL,
    club_id INT,
    category VARCHAR(32) NOT NULL DEFAULT 'GOALS_SKILLS',
    thumbnail_url TEXT NOT NULL,
    duration_seconds INT NOT NULL DEFAULT 45,
    like_count INT NOT NULL DEFAULT 0,
    hype_score INT NOT NULL DEFAULT 60,
    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    published_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_football_shorts_published_hype
    ON public.football_shorts (published_at DESC, hype_score DESC);

CREATE TABLE IF NOT EXISTS public.editorial_articles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL,
    author_name TEXT NOT NULL DEFAULT 'Dirza Aulia',
    author_role TEXT NOT NULL DEFAULT 'Lead Tactical Analyst & Football Editor',
    author_avatar TEXT NOT NULL DEFAULT '/app_icon.png',
    author_bio TEXT NOT NULL DEFAULT '',
    published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    read_time TEXT NOT NULL DEFAULT '8 min read',
    category TEXT NOT NULL,
    tags TEXT[] NOT NULL DEFAULT '{}',
    excerpt TEXT NOT NULL,
    hero_image TEXT NOT NULL DEFAULT '/app_icon.png',
    content TEXT[] NOT NULL,
    key_tactical_takeaways TEXT[] NOT NULL DEFAULT '{}',
    related_league TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
    source TEXT NOT NULL DEFAULT 'editorial',
    word_count INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_editorial_articles_status_published
    ON public.editorial_articles (status, published_at DESC);

CREATE TABLE IF NOT EXISTS public.highlight_reports (
    id BIGSERIAL PRIMARY KEY,
    match_id BIGINT NOT NULL,
    home_team_name TEXT,
    away_team_name TEXT,
    competition_name TEXT,
    reported_video_id TEXT NOT NULL,
    reason TEXT NOT NULL,
    note TEXT,
    device_id TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    discord_message_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.highlight_taxonomy (
    id TEXT PRIMARY KEY,
    category TEXT NOT NULL,
    language TEXT NOT NULL DEFAULT 'en',
    terms JSONB NOT NULL DEFAULT '[]'::jsonb,
    regex_patterns JSONB NOT NULL DEFAULT '[]'::jsonb,
    override_if_positive_highlight BOOLEAN NOT NULL DEFAULT FALSE,
    rejection_label TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.telemetry_state (
    key TEXT PRIMARY KEY,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.worker_cycles (
    id BIGSERIAL PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    start_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    timestamp TEXT NOT NULL DEFAULT '',
    mode TEXT NOT NULL DEFAULT 'daemon',
    next_sleep TEXT,
    cycle_index BIGINT
);

CREATE TABLE IF NOT EXISTS public.worker_events (
    event_id BIGSERIAL PRIMARY KEY,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    level TEXT NOT NULL DEFAULT 'INFO',
    subsystem TEXT NOT NULL DEFAULT '',
    action TEXT NOT NULL DEFAULT '',
    message TEXT NOT NULL DEFAULT '',
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS idx_worker_events_action_ts
    ON public.worker_events (action, timestamp DESC);

CREATE TABLE IF NOT EXISTS public.profiles (
    id TEXT PRIMARY KEY,
    email TEXT,
    display_name TEXT,
    avatar_url TEXT,
    is_premium BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.app_sessions (
    device_id TEXT PRIMARY KEY,
    app_version TEXT NOT NULL,
    version_code INT NOT NULL,
    platform TEXT NOT NULL DEFAULT 'android',
    last_active TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.device_club_follows (
    device_id TEXT NOT NULL,
    club_id INT NOT NULL,
    platform TEXT NOT NULL DEFAULT 'android',
    app_version TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (device_id, club_id)
);

CREATE TABLE IF NOT EXISTS public.fcm_dispatch_log (
    id BIGSERIAL PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    event_type TEXT NOT NULL DEFAULT '',
    topic TEXT NOT NULL,
    title TEXT NOT NULL DEFAULT '',
    body TEXT NOT NULL DEFAULT '',
    match_id BIGINT,
    club_id INT,
    http_status INT NOT NULL DEFAULT 0,
    ok BOOLEAN NOT NULL DEFAULT FALSE,
    error TEXT
);

CREATE TABLE IF NOT EXISTS public.fcm_delivery_daily (
    day DATE NOT NULL,
    app_id TEXT NOT NULL,
    accepted BIGINT NOT NULL DEFAULT 0,
    delivered_pct NUMERIC,
    delayed_pct NUMERIC,
    dropped_pct NUMERIC,
    fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (day, app_id)
);

CREATE TABLE IF NOT EXISTS public.processed_webhook_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id TEXT UNIQUE NOT NULL,
    event_type TEXT NOT NULL,
    app_user_id TEXT NOT NULL,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.user_analytics_events (
    id BIGSERIAL PRIMARY KEY,
    event_name TEXT NOT NULL,
    user_id TEXT,
    device_id TEXT,
    platform TEXT NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.app_crashes (
    id BIGSERIAL PRIMARY KEY,
    device_id TEXT,
    app_version TEXT NOT NULL DEFAULT '',
    version_code BIGINT NOT NULL DEFAULT 0,
    platform TEXT NOT NULL DEFAULT 'android',
    error_type TEXT NOT NULL,
    error_message TEXT NOT NULL,
    stack_trace TEXT NOT NULL DEFAULT '',
    device_model TEXT NOT NULL DEFAULT '',
    os_version TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.affiliate_merchandise (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    club_id TEXT,
    club_name TEXT NOT NULL,
    competition_code TEXT,
    category TEXT NOT NULL,
    product_title TEXT NOT NULL,
    asin TEXT,
    image_url TEXT,
    affiliate_url TEXT NOT NULL,
    marketplace TEXT NOT NULL DEFAULT 'US',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.broadcasters (
    broadcaster_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    channel_handle TEXT,
    channel_id TEXT,
    allowed_countries JSONB NOT NULL DEFAULT '[]'::jsonb,
    competitions JSONB NOT NULL DEFAULT '[]'::jsonb,
    status TEXT NOT NULL DEFAULT 'active'
);

-- +goose Down
DROP TRIGGER IF EXISTS protect_archive_matches ON public.matches;
DROP FUNCTION IF EXISTS public.protect_archive_matches_fn();
