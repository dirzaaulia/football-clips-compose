export * from './types-payload';
import type { ScannedVideo } from './types-payload';

export interface CandidateVerdict {
  candidateId: string;
  index: number;
  title: string;
  channel: string;
  url: string;
  isAccepted: boolean;
  verdictReason: string;
  evaluator: string;
  score: number;
  source?: string;
}

export interface DiscoveredCandidate {
  id: string;
  title: string;
  channel: string;
  source: 'RSS' | 'API_PLAYLIST' | 'API_SEARCH';
  url: string;
  duration?: number;
  isEmbeddable?: boolean;
  reach?: string;
}

export interface VideoRegionCoverage {
  videoId: string;
  role: 'PRIMARY' | 'BACKUP';
  channelHandle?: string;
  source?: string;
  allowedCount: number;
  blockedCount: number;
  percentage: number;
  targetMarketsCovered: string[];
  allowedCountries?: string[];
  blockedCountries?: string[];
  newlyUnlockedCount?: number;
}

export type CumulativeAvailabilityShape = {
  text: string;
  percentage: number;
  totalAllowedCount?: number;
  totalCountriesCount?: number;
  targetMarketsStatus: 'ALL_COVERED' | 'PARTIAL' | 'EXHAUSTED';
  coveredTargetMarkets: string[];
  missingTargetMarkets: string[];
  videoBreakdowns: VideoRegionCoverage[];
  nextCheckEta?: string;
  nextCheckTimestamp?: string;
  isExhausted?: boolean;
  sweepCount?: number;
  ceilingStatus?: 'RECOVERABLE' | 'UNREACHABLE_99';
  ceilingLabel?: string;
};

export type CumulativeAvailability = CumulativeAvailabilityShape;

export interface CandidateDetail {
  videoId: string;
  title: string;
  channel: string;
  duration?: number;
  watchabilityPct?: number;
  source?: string;
  isEmbeddable?: boolean;
  publishedAt?: string;
}

export interface MatchCycleRun {
  cycleId?: number;
  timestamp: string;
  mode?: string;
  query?: string;
  step1Channels: string[];
  step2Candidates: string[];
  step3Verdicts: CandidateVerdict[];
  step4Outcome: string;
  outcomeVideoId?: string;
  outcomeVideoUrl?: string;
  status: 'LINKED' | 'COOLDOWN' | 'UNLINKED' | 'SEARCHED';
  stoppedAtStep?: 1 | 2 | 3 | 4;
  stoppedReason?: string;
  nextCycleEta?: string;
  nextCycleTimestamp?: string;
  linkedChannelHandle?: string;
  linkedChannelTier?: string;
  worldwideAvailabilityText?: string;
  worldwidePercentage?: number;
  cumulativeAvailability?: CumulativeAvailability;
  ingestionSource?: 'WEBSUB' | 'RSS' | 'API' | 'MANUAL';
  scannedUploads?: Record<string, ScannedVideo[]>;
  durationMs?: number;
  quotaUsed?: number;
  candidatesList?: CandidateDetail[];
}

export interface MatchWaterfall {
  matchId: string;
  title: string;
  date: string;
  timestamp?: string;
  homeScore?: number | null;
  awayScore?: number | null;
  competitionId?: string;
  competitionName?: string;
  status: 'LINKED' | 'COOLDOWN' | 'UNLINKED' | 'SEARCHED';
  step1Channels: string[];
  step2Candidates: string[];
  step3Verdicts: CandidateVerdict[];
  step4Outcome: string;
  outcomeVideoUrl?: string;
  outcomeVideoId?: string;
  cooldownReason?: string;
  cooldownRemainingMinutes?: number;
  stoppedAtStep?: 1 | 2 | 3 | 4;
  stoppedReason?: string;
  nextCycleEta?: string;
  nextCycleTimestamp?: string;
  linkedChannelHandle?: string;
  linkedChannelTier?: string;
  worldwideAvailabilityText?: string;
  worldwidePercentage?: number;
  cumulativeAvailability?: CumulativeAvailability;
  ingestionSource?: 'WEBSUB' | 'RSS' | 'API' | 'MANUAL';
  cycles?: MatchCycleRun[];
}

export interface WeekCompetitionGroup {
  monthWeekKey: string;
  weekStart: string;
  weekEnd: string;
  competitions: {
    competitionId: string;
    competitionName: string;
    priority: number;
    matches: MatchWaterfall[];
  }[];
}

export type CoverageFilterType =
  | 'ALL'
  | 'LINKED'
  | 'COOLDOWN'
  | 'UNLINKED'
  | 'BELOW_TARGET'
  | 'WORLDWIDE_99';

export type SeasonFilterType = '2026' | '2025' | 'ALL';

export interface DbFinishedMatch {
  id: string | number;
  season?: number;
  competition_id?: string;
  competition_name?: string;
  utc_date?: string;
  status: string;
  home_team_name: string;
  away_team_name: string;
  home_score?: number | null;
  away_score?: number | null;
  highlight_video_id?: string | null;
  backup_highlight_video_id?: string | null;
  last_youtube_check?: string | null;
  youtube_region_info?: unknown;
  backup_youtube_region_info?: unknown;
  highlight_videos?: unknown;
}
