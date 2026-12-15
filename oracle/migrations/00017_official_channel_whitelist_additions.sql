-- +goose Up
-- Official channels found missing by the 2026-12 whitelist audit (docs/YOUTUBE_WHITELIST_AUDIT_2026-12.md).
-- Every channel id below was verified against the YouTube Data API (channels.list): title, handle,
-- country and subscriber count match the club, league or federation. Re-runnable.

-- 1) Clubs that previously shared a league channel now get their own official channel.
WITH c(team_name, comp, channel_id, handle) AS (
    VALUES
        ('Fluminense', 'BRA', 'UCAAPXtnzlg9krw6MtNbfR-g', '@fluminensefc'),
        ('Athletico-PR', 'BRA', 'UCUN1ASH969TSwnuUUU56TmA', '@athleticoparanaense'),
        ('Xerez', 'CDR', 'UCUFUw3zB0yRMQGxSlXs5_ZA', '@xerezdeportivo1842'),
        ('UD Castellonense', 'CDR', 'UC9e5nP2f5yQgISueYGqEf2g', '@cd_castellon'),
        ('SC Cambuur', 'DED', 'UCnZJsm8wS5_ZWPRHPINWeEw', '@sccambuurtv'),
        ('ADO Den Haag', 'DED', 'UCMAgISeFFMzClo_72HIL6GA', '@adodenhaagtv'),
        ('FC Groningen', 'DED', 'UC4YFrHs1ZzkW0BSuy0r7n6Q', '@fcgroningentv'),
        ('PEC Zwolle', 'DED', 'UCQ9ElvawvfGZip6ZtUvo2hQ', '@peczwolletv'),
        ('Go Ahead Eagles', 'DED', 'UCD3rTNWI-2AdprNnsXlC0nQ', '@goaheadeagles1902'),
        ('FC Nordsjælland', 'ECL', 'UC1KS6mtV06bk_fR_ouI4t2Q', '@fcnordsjllanddenmark'),
        ('Sint-Truidense', 'BEL1', 'UCC4QuegUxTmoXgWPhvzsCdw', '@kstvv_official'),
        ('Alavés', 'PD', 'UC5yHOZPDde9RWodH5bn4QgA', '@deportivoalaves1921'),
        ('Hamburg SV', 'BL1', 'UCUegZz1N_lW_5mKORkYykCw', '@hsv'),
        ('Persita', 'IDN', 'UCsUpdLrNPT5QTVFN5HqdNdQ', '@persitaofficial'),
        ('Al Nassr', 'SPL', 'UCHEQtltsiDd3p8ga-5nC-ow', '@alnassrsaudi'),
        ('Al Ettifaq', 'SPL', 'UC23pbkGY3zkouF1_sMywE2g', '@ettitube'),
        ('Al Hazem', 'SPL', 'UCDoqZZGa5aS7dvwFaDg_lHA', '@alhazemfc'),
        ('Grimsby Town', 'FAC', 'UCKrQFqGTgk68Cwaa8y350Sw', '@officialgtfc')
)
UPDATE public.supported_clubs s
SET youtube_channel_id = c.channel_id,
    youtube_handle = c.handle
FROM c
WHERE s.name = c.team_name
  AND s.competition_code = c.comp;

-- 2) Official league, cup and federation channels added as competition backups.
WITH b(comp, channel_ids) AS (
    VALUES
        ('CDR', ARRAY['UCQBxzdEPXjy05MtpfbdtMxQ']),
        ('SPL', ARRAY['UCqXAWrjSgLb0EPa_icPt-pw']),
        ('ENG2', ARRAY['UCCmo_NIuQR5eU4AvBa6sEQQ']),
        ('EFL', ARRAY['UCCmo_NIuQR5eU4AvBa6sEQQ', 'UCApKWe9YYSzSsZ0m5mLhl7g']),
        ('FAC', ARRAY['UCli5AB-aSOhTxiF0XZL58gQ', 'UC-jf5fAz5wu5T8W-I6Hl0bA', 'UCCuo5VY346080kg6D3Fz3-Q',
                      'UCApKWe9YYSzSsZ0m5mLhl7g']),
        ('UNL', ARRAY['UCVLu65vhESK74_u-6SAXqxg', 'UCkHTEcxO8F7NIvPWlx5XYQA']),
        ('FRI', ARRAY['UCVLu65vhESK74_u-6SAXqxg', 'UCkHTEcxO8F7NIvPWlx5XYQA'])
)
UPDATE public.competitions k
SET backup_channel_ids = ARRAY(
        SELECT DISTINCT e FROM unnest(k.backup_channel_ids || b.channel_ids) AS e
    ),
    updated_at = NOW()
FROM b
WHERE k.id = b.comp;

-- +goose Down
-- Data additions only; removing verified official channels is intentionally not automated.
SELECT 1;
