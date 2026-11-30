import { NextResponse } from 'next/server';
import { POSTGREST_URL } from '@/lib/site-config';

export const dynamic = 'force-static';

interface CompetitionDto {
  id: string;
  code?: string;
  name?: string;
  emblem_url?: string;
  emblem_dark_url?: string;
}

export async function GET() {
  try {
    const res = await fetch(
      `${POSTGREST_URL}/rest/v1/competitions?is_active=eq.true&order=display_order.asc`,
      { headers: { Accept: 'application/json' } },
    );

    if (res.ok) {
      const data = (await res.json()) as CompetitionDto[];
      if (Array.isArray(data) && data.length > 0) {
        return NextResponse.json(
          data.map((competition) => ({
            ...competition,
            code: competition.code || competition.id,
            emblem_url: competition.emblem_url || '',
            emblem_dark_url: competition.emblem_dark_url || competition.emblem_url || '',
          })),
        );
      }
    }
  } catch (err) {
    console.error('Failed to fetch dynamic competitions from PostgreSQL:', err);
  }

  return NextResponse.json([]);
}
