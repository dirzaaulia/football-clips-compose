'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, Clock } from 'lucide-react';
import type { UnifiedArticleItem, UnifiedFilterGroup } from '@/lib/unified-articles';
import { resolveEditorialImage } from './ArticleTacticalBanner';

const FILTER_GROUPS: UnifiedFilterGroup[] = [
  'All',
  'Match Reports',
  'Stats & Reviews',
  'Head-to-Head',
  'Guides',
];

function FilterPillRow({
  active,
  counts,
  onSelect,
}: {
  active: UnifiedFilterGroup;
  counts: Record<UnifiedFilterGroup, number>;
  onSelect: (g: UnifiedFilterGroup) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Article categories">
      {FILTER_GROUPS.filter((g) => g === 'All' || counts[g] > 0).map((group) => (
        <button
          key={group}
          type="button"
          role="tab"
          aria-selected={active === group}
          onClick={() => onSelect(group)}
          className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-tech font-bold transition-colors cursor-pointer border ${
            active === group
              ? 'bg-[#DFFF00] text-[#0A0A0C] border-[#DFFF00]'
              : 'bg-[#121316] text-white/75 border-white/10 hover:text-white hover:border-white/30'
          }`}
        >
          {group} <span className="opacity-70">({counts[group]})</span>
        </button>
      ))}
    </div>
  );
}

function ArticleCard({ item }: { item: UnifiedArticleItem }) {
  const coverSrc = item.kind === 'data'
    ? `/editorial/covers/${item.slug}.svg`
    : resolveEditorialImage(item.slug, item.heroImage, item.relatedLeague, item.category);
  return (
    <Link
      href={`/articles/${item.slug}`}
      className="group bg-[#1A1C22] hover:bg-[#252830] border border-white/10 hover:border-[#DFFF00]/40 rounded-2xl overflow-hidden transition-all flex flex-col justify-between cursor-pointer shadow-lg"
    >
      <div className="w-full aspect-[1200/630] bg-[#0B0C10] overflow-hidden border-b border-white/10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={coverSrc} alt={`${item.relatedLeague} — ${item.title}`} width={1200} height={630} loading="lazy" className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300" />
      </div>
      <div className="p-5 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between text-xs text-white/50 mb-2.5">
            <span className="font-tech font-bold text-[#DFFF00] uppercase tracking-wider">{item.category}</span>
            <span className="flex items-center gap-1 font-tech"><Clock className="w-3 h-3" />{item.readTime}</span>
          </div>
          <h3 className="font-tech text-base font-bold text-white group-hover:text-[#DFFF00] transition-colors mb-2 leading-snug">{item.title}</h3>
          <p className="text-xs text-white/60 line-clamp-3 leading-relaxed mb-4">{item.excerpt}</p>
        </div>
        <div className="flex items-center justify-between pt-3 border-t border-white/5 text-xs text-white/50">
          <span>By {item.authorName}</span>
          <span className="flex items-center gap-1 font-tech font-bold text-[#DFFF00] group-hover:translate-x-1 transition-transform">Read <ArrowRight className="w-3.5 h-3.5" /></span>
        </div>
      </div>
    </Link>
  );
}

export default function ArticlesCatalogClient({ items }: { items: UnifiedArticleItem[] }) {
  const [active, setActive] = useState<UnifiedFilterGroup>('All');
  const counts = useMemo(() => {
    const map: Record<UnifiedFilterGroup, number> = {
      All: items.length,
      'Match Reports': 0,
      'Stats & Reviews': 0,
      'Head-to-Head': 0,
      Guides: 0,
    };
    for (const item of items) map[item.filterGroup] += 1;
    return map;
  }, [items]);
  const visible = useMemo(
    () => (active === 'All' ? items : items.filter((i) => i.filterGroup === active)),
    [items, active],
  );
  return (
    <section className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-white/10">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-[#DFFF00]" />
          <h2 className="font-scoreboard text-2xl text-white uppercase tracking-wider">Latest Articles</h2>
        </div>
        <FilterPillRow active={active} counts={counts} onSelect={setActive} />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {visible.map((item) => <ArticleCard key={item.slug} item={item} />)}
      </div>
    </section>
  );
}
