-- +goose Up
-- 62 fixtures existed twice: the legacy football-data import and ESPN. The ESPN row is kept; a video that only the
-- legacy row had moves to it. Active season only. Database backup: ~/backups/footballclips-pre-merge-20261218.dump
CREATE TEMP TABLE fixture_merge (old_id BIGINT PRIMARY KEY, keep_id BIGINT NOT NULL);
INSERT INTO fixture_merge (old_id, keep_id) VALUES
    (558579, 401875005),
    (558580, 401874789),
    (558581, 401874776),
    (558582, 401875021),
    (558583, 401874951),
    (558584, 401874764),
    (558586, 401874754),
    (558587, 401874763),
    (558588, 401874947),
    (559666, 401876448),
    (559667, 401876441),
    (559668, 401876445),
    (559669, 401876447),
    (559670, 401876443),
    (559671, 401876440),
    (559674, 401876446),
    (560592, 401878772),
    (560593, 401879268),
    (560594, 401878774),
    (560595, 401878775),
    (560596, 401879266),
    (560597, 401879267),
    (560598, 401879264),
    (560599, 401879265),
    (560600, 401878773),
    (560601, 401878776),
    (564699, 401882856),
    (564700, 401882853),
    (564701, 401882855),
    (564702, 401882848),
    (564703, 401882854),
    (564704, 401882852),
    (564705, 401882850),
    (564706, 401882851),
    (564707, 401882847),
    (565812, 401884776),
    (565813, 401884773),
    (565814, 401884774),
    (565815, 401884780),
    (565816, 401884778),
    (565817, 401884775),
    (565818, 401884779),
    (565819, 401884777),
    (565820, 401884781),
    (575341, 401915418),
    (575342, 401915436),
    (575343, 401915413),
    (575344, 401915435),
    (575345, 401915412),
    (575346, 401915417),
    (575347, 401915411),
    (575348, 401915434),
    (575349, 401915410),
    (575350, 401915415),
    (575351, 401915416),
    (575352, 401915414),
    (575353, 401915407),
    (575354, 401915393),
    (575355, 401915409),
    (575356, 401915408),
    (575357, 401915406),
    (575358, 401915405);
DELETE FROM fixture_merge f WHERE NOT EXISTS (
    SELECT 1 FROM public.matches k WHERE k.id = f.keep_id AND k.season = public.active_season());

UPDATE public.matches k SET highlight_video_id = o.highlight_video_id, youtube_region_info = o.youtube_region_info,
    highlight_videos = o.highlight_videos
FROM fixture_merge f JOIN public.matches o ON o.id = f.old_id
WHERE k.id = f.keep_id AND COALESCE(k.highlight_video_id, '') = '' AND COALESCE(o.highlight_video_id, '') <> '';

UPDATE public.matches k SET backup_highlight_video_id = o.backup_highlight_video_id,
    backup_youtube_region_info = o.backup_youtube_region_info
FROM fixture_merge f JOIN public.matches o ON o.id = f.old_id
WHERE k.id = f.keep_id AND COALESCE(k.backup_highlight_video_id, '') = ''
  AND COALESCE(o.backup_highlight_video_id, '') NOT IN ('', COALESCE(k.highlight_video_id, ''));

UPDATE public.fcm_dispatch_log l SET match_id = f.keep_id FROM fixture_merge f WHERE l.match_id = f.old_id;
UPDATE public.highlight_reports r SET match_id = f.keep_id FROM fixture_merge f WHERE r.match_id = f.old_id;
DELETE FROM public.matches m USING fixture_merge f WHERE m.id = f.old_id AND m.season = public.active_season();
DROP TABLE fixture_merge;

-- +goose Down
SELECT 1;
