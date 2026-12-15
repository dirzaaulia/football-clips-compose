import { useUserRegion } from '@/hooks/useUserRegion';
import { resolveRegionVideoId } from '@/components/match/matchPlayHelper';
import type { MatchRecord } from '@/lib/database';

type CardVideoMatch = Pick<
  MatchRecord,
  | 'highlight_video_id'
  | 'backup_highlight_video_id'
  | 'youtube_region_info'
  | 'backup_youtube_region_info'
  | 'external_video_id'
>;

/**
 * Video id a card should show as its thumbnail: the same video the player will start with,
 * so the thumbnail never disagrees with what plays (primary vs backup, region, embeddable).
 */
export function resolveCardVideoId(match: CardVideoMatch, country: string | null): string | null {
  return (
    resolveRegionVideoId(match as MatchRecord, country) ||
    match.highlight_video_id ||
    match.external_video_id ||
    null
  );
}

export function useCardVideoId(match: CardVideoMatch): string | null {
  const { country } = useUserRegion();
  return resolveCardVideoId(match, country);
}

export function cardThumbUrl(videoId: string | null, quality = 'hqdefault'): string | null {
  return videoId ? `https://i.ytimg.com/vi/${videoId}/${quality}.jpg` : null;
}
