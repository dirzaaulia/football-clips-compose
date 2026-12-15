import { NextResponse } from 'next/server';
import { POSTGREST_URL } from '@/lib/site-config';

export const dynamic = 'force-static';

interface SupportedClubDto {
  id: string;
  name: string;
  short_name?: string;
  competition_code: string;
  competition_name: string;
  crest_url?: string;
  team_id?: number;
  aliases?: string[];
}

export async function GET() {
  try {
    const res = await fetch(
      `${POSTGREST_URL}/rest/v1/supported_clubs?is_active=eq.true&order=name.asc`,
      { headers: { Accept: 'application/json' } },
    );

    if (res.ok) {
      const data = (await res.json()) as SupportedClubDto[];
      if (Array.isArray(data) && data.length > 0) {
        const mapped = data.map((dto) => {
          const crest =
            dto.crest_url ||
            (dto.team_id ? `https://a.espncdn.com/i/teamlogos/soccer/500-dark/${dto.team_id}.png` : '');
          const short = dto.short_name || dto.name.slice(0, 15);
          return {
            id: dto.id,
            name: dto.name,
            short_name: short,
            shortName: short,
            competition_code: dto.competition_code,
            leagueCode: dto.competition_code,
            competition_name: dto.competition_name,
            leagueName: dto.competition_name,
            crest_url: crest,
            crestUrl: crest,
            aliases: dto.aliases || [],
            team_id: dto.team_id || null,
          };
        });
        return NextResponse.json(mapped);
      }
    }
  } catch (err) {
    console.error('Failed to fetch dynamic supported clubs from PostgreSQL:', err);
  }

  return NextResponse.json([]);
}
