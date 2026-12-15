import { describe, expect, it } from 'vitest';
import { resolveCardVideoId } from '@/lib/playback-video';
import type { RegionRestriction } from '@/lib/database';

const worldwide: RegionRestriction = { embeddable: true };
const noEmbed: RegionRestriction = { embeddable: false };
const gbOnly: RegionRestriction = { embeddable: true, allowed: ['GB'] };

describe('resolveCardVideoId', () => {
  it('uses primary when it is embeddable', () => {
    expect(
      resolveCardVideoId(
        { highlight_video_id: 'P', backup_highlight_video_id: 'B', youtube_region_info: worldwide, backup_youtube_region_info: worldwide },
        'ID',
      ),
    ).toBe('P');
  });

  it('uses backup when primary is not embeddable', () => {
    expect(
      resolveCardVideoId(
        { highlight_video_id: 'P', backup_highlight_video_id: 'B', youtube_region_info: noEmbed, backup_youtube_region_info: worldwide },
        'ID',
      ),
    ).toBe('B');
  });

  it('uses backup when primary is blocked in the user country', () => {
    expect(
      resolveCardVideoId(
        { highlight_video_id: 'P', backup_highlight_video_id: 'B', youtube_region_info: gbOnly, backup_youtube_region_info: worldwide },
        'ID',
      ),
    ).toBe('B');
  });

  it('keeps primary when there is no backup', () => {
    expect(resolveCardVideoId({ highlight_video_id: 'P', youtube_region_info: noEmbed }, 'ID')).toBe('P');
  });

  it('falls back to primary when everything is blocked', () => {
    expect(
      resolveCardVideoId(
        { highlight_video_id: 'P', backup_highlight_video_id: 'B', youtube_region_info: gbOnly, backup_youtube_region_info: gbOnly },
        'ID',
      ),
    ).toBe('P');
  });

  it('falls back to the external id and null', () => {
    expect(resolveCardVideoId({ external_video_id: 'E' }, null)).toBe('E');
    expect(resolveCardVideoId({}, null)).toBeNull();
  });
});
