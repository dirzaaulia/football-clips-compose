-- +goose Up
-- Whitelist correction: clubs/federations whose stored channel was a personal, fan, unrelated or wrong-club channel.
-- Replacement ids were resolved through the YouTube Data API (title, handle, country, subscribers) by fc-audit-channels + manual verification.
-- Clubs with no verifiable official channel are cleared and fall back to their competition channels.

UPDATE public.supported_clubs SET youtube_channel_id='UCXuBAfEJGzrDI962POtwOdA', youtube_handle='@aztv', updated_at=NOW() WHERE name='AZ Alkmaar' AND youtube_channel_id='UCTCO3NaW_heI8H6U7f43Now';
UPDATE public.supported_clubs SET youtube_channel_id='UCI1HLqz0ZNQcxY58CATSnew', youtube_handle='@rafcofficial', updated_at=NOW() WHERE name='Antwerp' AND youtube_channel_id='UCrqMRgusk3cyVyemN0AQICg';
UPDATE public.supported_clubs SET youtube_channel_id='UCHqgfi07qgscpyjlvibkYjw', youtube_handle='@atlasfc', updated_at=NOW() WHERE name='Atlas' AND youtube_channel_id='UC2tue1-djqOKs8sPuWW7InQ';
UPDATE public.supported_clubs SET youtube_channel_id='UCcAV1UxgHz4czIBJp9zwNyg', youtube_handle='@borussiamonchengladbach', updated_at=NOW() WHERE name='Borussia Mönchengladbach' AND youtube_channel_id='UC3GgX1PpqRmAkf0lFyWhBJQ';
UPDATE public.supported_clubs SET youtube_channel_id='UCx4A5iThing38J7V05aLL2g', youtube_handle='@charlotte.f.c', updated_at=NOW() WHERE name='Charlotte FC' AND youtube_channel_id='UCXz2uNQzhzHlTV2_SLRhjiQ';
UPDATE public.supported_clubs SET youtube_channel_id='UC20Js1LPo3Quksjpo7k48Wg', youtube_handle='@cfcruzazul', updated_at=NOW() WHERE name='Cruz Azul' AND youtube_channel_id='UCsZIMYuSIiwx8pk62qKmqRQ';
UPDATE public.supported_clubs SET youtube_channel_id='UC6vpARgHA0oSqtBgYcVWdHg', youtube_handle='@gnkdinamozagrebtv', updated_at=NOW() WHERE name='Dinamo Zagreb' AND youtube_channel_id='UCldRDEKHfzNuigJy7WlUchQ';
UPDATE public.supported_clubs SET youtube_channel_id='UCO6SSgjx8XIuYkvRowhdrsw', youtube_handle='@jagatvjagiellonia1920', updated_at=NOW() WHERE name='Jagiellonia Bialystok' AND youtube_channel_id='UC_kxDgv2dM-rdZo_VKb03pQ';
UPDATE public.supported_clubs SET youtube_channel_id='UCTLB_4XSSGi0cXihfMjOXkw', youtube_handle='@kairattv', updated_at=NOW() WHERE name='Kairat Almaty' AND youtube_channel_id='UC3ojENTugRvBbF16y2a0QqQ';
UPDATE public.supported_clubs SET youtube_channel_id='UC-nrAHj3e6bywZ1SIr5UUOQ', youtube_handle='@havreathleticclub', updated_at=NOW() WHERE name='Le Havre AC' AND youtube_channel_id='UCHnt0WEwMoiFRjjCdIcWElQ';
UPDATE public.supported_clubs SET youtube_channel_id='UCT3eNEwCL6lpGlCfaCXJSkQ', youtube_handle='@hollytube0310', updated_at=NOW() WHERE name='Mito Hollyhock' AND youtube_channel_id='UCPUgrNAW2EzXCgQhnO28-Iw';
UPDATE public.supported_clubs SET youtube_channel_id='UClDif_C8e6wNvQBz9Na5aGQ', youtube_handle='@nec-nijmegen-1900', updated_at=NOW() WHERE name='NEC Nijmegen' AND youtube_channel_id='UCF4UEYKNui8ytU9vC9h58fg';
UPDATE public.supported_clubs SET youtube_channel_id='UC9MFlukQZouuvQYCOFQZM_g', youtube_handle='@clubnecaxa', updated_at=NOW() WHERE name='Necaxa' AND youtube_channel_id='UCduDVU9scVGanbCbVgiSyfA';
UPDATE public.supported_clubs SET youtube_channel_id='UCWSRYI78ApCEDssqg5UjXKw', youtube_handle='@pnefcofficial', updated_at=NOW() WHERE name='Preston North End' AND youtube_channel_id='UCNT2e7Og56vm5_V-yJWvglA';
UPDATE public.supported_clubs SET youtube_channel_id='UCYfsbb6LEbTfgfQmeZ56DoQ', youtube_handle='@clubpuebla', updated_at=NOW() WHERE name='Puebla' AND youtube_channel_id='UCfph1HwbVdzi2MW74vstW-w';
UPDATE public.supported_clubs SET youtube_channel_id='UCJtXEm9B7sY2ZeCATgRt--A', youtube_handle='@clubqueretaro', updated_at=NOW() WHERE name='Querétaro' AND youtube_channel_id='UCkjb7RG3NMEITQeerbG9jWw';
UPDATE public.supported_clubs SET youtube_channel_id='UCMQNvtfE_uj64orMYYp82Kw', youtube_handle='@verdychannel', updated_at=NOW() WHERE name='Tokyo Verdy 1969' AND youtube_channel_id='UCZkN1kYkfNim2918edW11cg';
UPDATE public.supported_clubs SET youtube_channel_id='UCJvmOfsUHyKa6K7xNR8KjjA', youtube_handle='@svenskfotboll', updated_at=NOW() WHERE name='Sweden' AND youtube_channel_id='UCaQHxlbPAmh7VWRudyRkwjw';
UPDATE public.supported_clubs SET youtube_channel_id='UCqNNxN4yHqIg-jB9fqc5Ang', youtube_handle='@canalfef', updated_at=NOW() WHERE name='Ecuador' AND youtube_channel_id='UCT2SENSG7HLpR8MWkH-RV7A';
UPDATE public.supported_clubs SET youtube_channel_id='UCG71o0fixuFizhQUZY5xYrw', youtube_handle='@fastvsingapore', updated_at=NOW() WHERE name='Singapore' AND youtube_channel_id='UCiAT8XB4TXKE7FnueCu45Kw';
UPDATE public.supported_clubs SET youtube_channel_id='UCeJlXGyEl7kBgQJKADAHM3A', youtube_handle='@fff', updated_at=NOW() WHERE name='France' AND youtube_channel_id='UCuxiacueNMDlnjIaqwzRh8A';
UPDATE public.supported_clubs SET youtube_channel_id='UCb6UI3zJS_1zblk36r2EAvA', youtube_handle='@fedefutguate', updated_at=NOW() WHERE name='Guatemala' AND youtube_channel_id='UCsYMF2Y0e7mPLuFpUD6YJYw';
UPDATE public.supported_clubs SET youtube_channel_id='UCAOEnv_uPWHAOgIV_t-oMZA', youtube_handle='@kvcwesterlo2024', updated_at=NOW() WHERE name='KVC Westerlo' AND youtube_channel_id='UCUnVodBnteAdGONNcUpS_kw';

UPDATE public.supported_clubs SET youtube_channel_id=NULL, youtube_handle=NULL, updated_at=NOW() WHERE name='Iraq' AND youtube_channel_id='UCBnZ16ahKA2DZ_T5W0FPUXg';
UPDATE public.supported_clubs SET youtube_channel_id=NULL, youtube_handle=NULL, updated_at=NOW() WHERE name='Al-Faisaly SC' AND youtube_channel_id='UCmXLDU8dDuHqZLRoIGVd6qg';
UPDATE public.supported_clubs SET youtube_channel_id=NULL, youtube_handle=NULL, updated_at=NOW() WHERE name='Al-Gharafa' AND youtube_channel_id='UCPsC8WYpJ-ynGcxwdgRO1DA';
UPDATE public.supported_clubs SET youtube_channel_id=NULL, youtube_handle=NULL, updated_at=NOW() WHERE name='Arkadag FK' AND youtube_channel_id='UCZvJN24pVZP0r5yaRwlcW7Q';
UPDATE public.supported_clubs SET youtube_channel_id=NULL, youtube_handle=NULL, updated_at=NOW() WHERE name='Beijing Guoan' AND youtube_channel_id='UC4gENL0K5J_gTODGW0dN3fQ';
UPDATE public.supported_clubs SET youtube_channel_id=NULL, youtube_handle=NULL, updated_at=NOW() WHERE name='Bosnia and Herzegovina' AND youtube_channel_id='UCPqVGgWxHiYYNduAfsetw-g';
UPDATE public.supported_clubs SET youtube_channel_id=NULL, youtube_handle=NULL, updated_at=NOW() WHERE name='Costa Rica' AND youtube_channel_id='UCHIN8JdI7BvFuyjvxS_KdKA';
UPDATE public.supported_clubs SET youtube_channel_id=NULL, youtube_handle=NULL, updated_at=NOW() WHERE name='Hapoel Be''er' AND youtube_channel_id='UCm2TjfWQZy51RRpKB2et-Fw';
UPDATE public.supported_clubs SET youtube_channel_id=NULL, youtube_handle=NULL, updated_at=NOW() WHERE name='Paraguay' AND youtube_channel_id='UCGl7qfFQmsXIz0j5O-BEeAg';
UPDATE public.supported_clubs SET youtube_channel_id=NULL, youtube_handle=NULL, updated_at=NOW() WHERE name='South Africa' AND youtube_channel_id='UC49nSrMOkPsGVR9GPTVBVRA';
UPDATE public.supported_clubs SET youtube_channel_id=NULL, youtube_handle=NULL, updated_at=NOW() WHERE name='Turkey' AND youtube_channel_id='UCc_eoLoYY1UfljdXKQZb5Fg';
UPDATE public.supported_clubs SET youtube_channel_id=NULL, youtube_handle=NULL, updated_at=NOW() WHERE name='Tai Po FC' AND youtube_channel_id='UCOmCvgNTS_tf4K3AxDo-jWA';
UPDATE public.supported_clubs SET youtube_channel_id=NULL, youtube_handle=NULL, updated_at=NOW() WHERE name='UD Castellonense' AND youtube_channel_id='UC9e5nP2f5yQgISueYGqEf2g';
UPDATE public.supported_clubs SET youtube_channel_id=NULL, youtube_handle=NULL, updated_at=NOW() WHERE name='Waasland-Beveren' AND youtube_channel_id='UClZgG80O4WMdtAYcu9_QdPw';

-- +goose Down
SELECT 1;
