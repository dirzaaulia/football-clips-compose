import React from 'react';
import coverManifest from '@/data/generated-covers.json';

const COVERS = coverManifest as Record<string, string>;

export function resolveEditorialImage(slug: string, heroImage: string | undefined, relatedLeague: string, category: string): string {
  if (slug && COVERS[slug]) {
    return COVERS[slug];
  }
  if (heroImage && heroImage.startsWith('/editorial/')) {
    return heroImage;
  }
  const league = (relatedLeague || '').toLowerCase();
  const cat = (category || '').toLowerCase();
  if (league.includes('premier') || league === 'pl') return '/editorial/premier-league.svg';
  if (league.includes('liga') || league === 'pd') return '/editorial/la-liga.svg';
  if (league.includes('serie') || league === 'sa') return '/editorial/serie-a.svg';
  if (league.includes('bundes') || league === 'bl1') return '/editorial/bundesliga.svg';
  if (league.includes('champion') || league === 'cl') return '/editorial/champions-league.svg';
  if (cat.includes('match')) return '/editorial/match-report.svg';
  return '/editorial/tactical-analysis.svg';
}

interface ArticleTacticalBannerProps {
  slug: string;
  category: string;
  relatedLeague: string;
  title: string;
  heroImage?: string;
}

export default function ArticleTacticalBanner({
  slug,
  category,
  relatedLeague,
  title,
  heroImage,
}: ArticleTacticalBannerProps) {
  const imageSrc = resolveEditorialImage(slug, heroImage, relatedLeague, category);

  return (
    <figure className="relative w-full overflow-hidden rounded-2xl border border-white/10 bg-[#0B0C10] shadow-xl">
      <div className="relative w-full aspect-[1200/630] max-h-80 sm:max-h-96 overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageSrc}
          alt={`${relatedLeague} — ${title}`}
          width={1200}
          height={630}
          className="w-full h-full object-cover"
          loading="eager"
        />
      </div>
      <figcaption className="px-4 py-2.5 bg-[#121316] border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs font-tech text-[#A1A1AA]">
        <span>{category} • {relatedLeague}</span>
        <span className="text-[#DFFF00] font-semibold">Football Highlights &amp; Clips</span>
      </figcaption>
    </figure>
  );
}
