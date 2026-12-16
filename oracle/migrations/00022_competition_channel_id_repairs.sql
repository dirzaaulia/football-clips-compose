-- +goose Up
-- Competition channel ids that did not exist on YouTube (found by fc-audit-channels) are replaced by the ids of the
-- handles already stored next to them, resolved through the YouTube Data API (channels.list forHandle).
UPDATE public.competitions SET youtube_channel_id = 'UClhp9g6TPiqCTOlcw0ROfNg' WHERE youtube_channel_id = 'UC4i_9WvfPRTuRFFb74YM1Mg';
UPDATE public.competitions SET youtube_channel_id = 'UCnj0TjaM0wyxkAWW_nz8_1g' WHERE id = 'WCQ_AFC' AND youtube_channel_id = 'UCJD_ajImG_lpeuK6WTvYI0A';

-- TNT Sports, CBS Sports Golazo, CazeTV, TNT Sports Brasil, Vidio Sports (Indonesia only).
UPDATE public.competitions SET backup_channel_ids = array_replace(backup_channel_ids, 'UC4i_9WvfPRTuRFFb74YM1Mg', 'UClhp9g6TPiqCTOlcw0ROfNg');
UPDATE public.competitions SET backup_channel_ids = array_replace(backup_channel_ids, 'UCqYgW3bT1_K0i_tKk0d8Zg', 'UCET00YnetHT7tOpu12v8jxg');
UPDATE public.competitions SET backup_channel_ids = array_replace(backup_channel_ids, 'UCkz8VjQ_n4rP5tFwQx0_8wA', 'UCZiYbVptd3PVPf4f6eR6UaQ');
UPDATE public.competitions SET backup_channel_ids = array_replace(backup_channel_ids, 'UCt7m_dKq_kX8y_j6pM4m3_A', 'UCs-6sCz2LJm1PrWQN4ErsPw');
UPDATE public.competitions SET backup_channel_ids = array_replace(backup_channel_ids, 'UCbL9f6s_w9x8c_0w9kH0v4Q', 'UCoRuKUdWlO77YDg8XoTArjQ'), backup_channel_handles = '{@vidio_sports}' WHERE id = 'IDN';
-- Indonesian-only Vidio is not a worldwide source for European competitions.
UPDATE public.competitions SET backup_channel_ids = array_remove(backup_channel_ids, 'UCbL9f6s_w9x8c_0w9kH0v4Q'), backup_channel_handles = array_remove(backup_channel_handles, '@Vidio');
-- Ids that never resolved and have no known owner.
UPDATE public.competitions SET backup_channel_ids = array_remove(array_remove(array_remove(backup_channel_ids, 'UCqTk20u3-FpvzZgE2nI2u6Q'), 'UC9kU67E36kK7K_4lTzV960g'), 'UCn4Gg7zF4e0_9fD-XU6sZtg');
-- Remove duplicates, keep order.
UPDATE public.competitions SET backup_channel_ids = ARRAY(
    SELECT x FROM unnest(backup_channel_ids) WITH ORDINALITY t(x, o) GROUP BY x ORDER BY min(o))
WHERE backup_channel_ids IS NOT NULL;

-- +goose Down
SELECT 1;
