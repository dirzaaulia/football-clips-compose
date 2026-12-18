import { describe, expect, it } from 'vitest';
import { isHighlightWatchable, resolveCardVideoId } from '@/lib/playback-video';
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

describe('isHighlightWatchable', () => {
  const ukOnly = { allowed: ['GB', 'IE'] };
  const base = { highlight_video_id: 'sky', youtube_region_info: ukOnly };

  it('hides a locked highlight without a usable backup', () => {
    expect(isHighlightWatchable(base, 'ID')).toBe(false);
    expect(isHighlightWatchable({ ...base, backup_highlight_video_id: 'b', backup_youtube_region_info: ukOnly }, 'ID')).toBe(false);
  });

  it('keeps it when the backup plays, the country is allowed, or unknown', () => {
    expect(isHighlightWatchable({ ...base, backup_highlight_video_id: 'club' }, 'ID')).toBe(true);
    expect(isHighlightWatchable(base, 'GB')).toBe(true);
    expect(isHighlightWatchable(base, null)).toBe(true);
  });
});

describe('country aware pick', () => {
  const pick = (primary: RegionRestriction, backup: RegionRestriction) =>
    resolveCardVideoId(
      { highlight_video_id: 'P', backup_highlight_video_id: 'B', youtube_region_info: primary, backup_youtube_region_info: backup },
      'ID',
    );

  it('covers every embed combination', () => {
    expect(pick(worldwide, noEmbed)).toBe('P');
    expect(pick(noEmbed, noEmbed)).toBe('P');
  });

  it('never picks a video blocked in the country', () => {
    expect(pick(noEmbed, gbOnly)).toBe('P');
    expect(pick(gbOnly, noEmbed)).toBe('B');
  });
});

describe('alternate highlights per viewer country', () => {
  const spainOnly: RegionRestriction = { embeddable: true, allowed: ['GB'] };
  const base = {
    highlight_video_id: 'P',
    backup_highlight_video_id: 'B',
    youtube_region_info: spainOnly,
    backup_youtube_region_info: { embeddable: true, allowed: ['US'] },
    alt_videos: [
      { video_id: 'ES1', embeddable: false, allowed: ['ES'] },
      { video_id: 'JP1', embeddable: true, allowed: ['JP', 'KR'] },
    ],
  };

  it('picks the alternate that is open in the viewer country', () => {
    expect(resolveCardVideoId(base, 'JP')).toBe('JP1');
  });

  it('uses a non embeddable alternate when it is the only one open', () => {
    expect(resolveCardVideoId(base, 'ES')).toBe('ES1');
  });

  it('keeps primary first when it is open', () => {
    expect(resolveCardVideoId(base, 'GB')).toBe('P');
  });

  it('hides the highlight when every video is blocked in the country', () => {
    expect(isHighlightWatchable(base, 'BR')).toBe(false);
    expect(isHighlightWatchable(base, 'JP')).toBe(true);
  });
});
