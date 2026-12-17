-- +goose Up
-- Official channels whose videos were already linked but were not assigned to the competition.
INSERT INTO public.channel_assignments (channel_id, scope, scope_id, tier, priority, allowed_countries, season_from)
SELECT v.channel_id, 'competition', v.comp, t.tier, t.priority, '[]'::jsonb, 0
FROM (VALUES ('UCvEJrtUk0C2wh3P-9DOdblA', 'BRA'), ('UCZ_CFW8uD1g8RTVaJzEc-0w', 'UNL'),
             ('UCZ_CFW8uD1g8RTVaJzEc-0w', 'FRI')) AS v (channel_id, comp)
CROSS JOIN LATERAL (
    SELECT tier, priority FROM public.channel_assignments
    WHERE scope = 'competition' AND channel_id = v.channel_id ORDER BY priority LIMIT 1) t
WHERE NOT EXISTS (
    SELECT 1 FROM public.channel_assignments a
    WHERE a.channel_id = v.channel_id AND a.scope = 'competition' AND a.scope_id = v.comp);

-- +goose Down
DELETE FROM public.channel_assignments
WHERE scope = 'competition' AND (channel_id, scope_id) IN
    (('UCvEJrtUk0C2wh3P-9DOdblA', 'BRA'), ('UCZ_CFW8uD1g8RTVaJzEc-0w', 'UNL'), ('UCZ_CFW8uD1g8RTVaJzEc-0w', 'FRI'));
