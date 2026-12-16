export interface QuotaStatus {
  limit: number;
  remaining: number;
  hits_today: number;
  pt_date: string;
  hours_until_reset: number;
  is_exhausted: boolean;
  /** `cloud_monitoring` (Google's own count) or `daemon_counter` (fallback). */
  source?: string;
  /** Absolute reset instant (UTC, RFC 3339). */
  resets_at?: string;
  /** search.list requests today; Google meters these in a separate daily bucket. */
  search_hits?: number;
  search_limit?: number;
  synced_at?: string;
}

export interface PipelineInfo {
  cycle_index?: number;
  sweep_index?: number;
  cadence: string;
  status: string;
  last_sync?: string;
  last_sweep?: string;
  mode: string;
}

export interface TelemetryCycle {
  id: number;
  cycle_index: number;
  timestamp: string;
  created_at: string;
  mode: string;
  pipeline: string;
  subsystem?: string;
  next_sleep?: string;
  summary?: {
    total_events?: number;
    matches_checked?: number;
    matches_linked?: number;
    cooldown_count?: number;
    status?: string;
  };
}

export interface TelemetryEvent {
  id?: number;
  cycle_id?: number;
  pipeline?: string;
  subsystem?: string;
  event_text: string;
  level?: string;
  code?: string;
  match_id?: string | number | null;
  attributes?: Record<string, unknown>;
  created_at?: string;
}

export interface TelemetryPayload {
  updated_at: string;
  cycle_count: number;
  quota: QuotaStatus;
  pipelines: Record<string, PipelineInfo>;
  cycles: TelemetryCycle[];
  events: TelemetryEvent[];
}

export interface NotificationItem {
  id: string;
  timestamp: string;
  event_type: string;
  title: string;
  body: string;
  match_id: string;
  home_team: string;
  away_team: string;
  club_ids: number[];
  channel_id: string;
  ok?: boolean;
  error?: string;
  audience?: {
    total_devices?: number;
    distinct_users?: number;
    platform_breakdown?: { android?: number; web?: number };
    target_tokens?: number;
    success_count?: number;
    failure_count?: number;
    total_recipients?: number;
  };
}

export interface NotificationsPayload {
  updated_at: string;
  count: number;
  raw_total?: number;
  raw_ok?: number;
  raw_failed?: number;
  notifications: NotificationItem[];
}

export interface ScannedVideo {
  id: string;
  title: string;
  publishedAt?: string;
  source?: 'rss' | 'api' | 'api_playlist';
}

export interface AudienceDevice {
  device_id: string;
  user_id: string;
  platform: string;
  device_name: string;
  app_version: string;
  last_active: string;
  favorite_clubs: number[];
}

export interface AudiencePayload {
  updated_at: string;
  total_registered_users: number;
  total_registered_devices: number;
  clubs?: Record<
    string,
    {
      club_id: number;
      total_devices: number;
      distinct_users: number;
      last_followed?: string;
      platform_breakdown?: { android?: number; web?: number };
    }
  >;
  devices?: Record<string, AudienceDevice>;
}

export interface AppSessionItem {
  id?: number;
  device_id: string;
  app_version: string;
  version_code: number;
  platform: string;
  created_at: string;
  last_active?: string;
  device_name?: string | null;
  country?: string | null;
  city?: string | null;
  ip_address?: string | null;
}

export interface WebSubNotificationItem {
  id: string;
  videoId: string;
  title: string;
  channel?: string;
  verdict: 'LINKED' | 'REJECTED' | 'IGNORED';
  reason?: string;
  matchedMatch?: { id: string; homeTeam: string; awayTeam: string; comp: string };
  evaluator?: string;
  timestamp: string;
}

export interface UserAnalyticsEvent {
  id: number;
  event_name: string;
  user_id?: string | null;
  device_id?: string | null;
  platform: string;
  payload: Record<string, unknown>;
  created_at: string;
  device_name?: string | null;
  country?: string | null;
  city?: string | null;
  ip_address?: string | null;
}

export type TelemetryTab =
  | 'highlights'
  | 'fixtures'
  | 'shorts'
  | 'websub'
  | 'notifications'
  | 'analytics'
  | 'apikeys';
