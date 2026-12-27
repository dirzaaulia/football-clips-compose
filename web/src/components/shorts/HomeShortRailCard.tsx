import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { FootballShortRecord } from '@/lib/shorts';
import { formatCompactCount, formatShortCategory } from '@/lib/format';
import { hasFreshLikes } from '@/lib/shortStats';

export default function HomeShortRailCard({ short }: { short: FootballShortRecord }) {
  const thumbUrl =
    short.thumbnail_url || `https://i.ytimg.com/vi/${short.youtube_video_id}/hqdefault.jpg`;

  return (
    <Link
      href={`/shorts?id=${short.id}`}
      className="group relative aspect-[9/16] rounded-xl overflow-hidden bg-[#121316] border border-white/10 hover:border-[#DFFF00]/50 transition-transform duration-300 hover:scale-[1.03] shadow-md flex flex-col justify-end p-3 cursor-pointer"
    >
      <Image
        src={thumbUrl}
        alt={short.title}
        fill
        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 16vw"
        className="object-cover group-hover:scale-110 transition-transform duration-500 opacity-80"
        unoptimized
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0C] via-[#0A0A0C]/50 to-transparent" />

      <div className="relative z-10 space-y-1.5">
        <span className="inline-block px-2 py-0.5 rounded bg-[#DFFF00] text-[#0A0A0C] font-tech text-xs uppercase font-black tracking-wider">
          {formatShortCategory(short.category)}
        </span>

        <h4 className="font-tech text-sm sm:text-base font-extrabold text-white line-clamp-2 leading-snug group-hover:text-[#DFFF00] transition-colors">
          {short.title}
        </h4>

        {hasFreshLikes(short) ? (
          <span className="font-tech text-xs font-bold text-white/80 block">
            {formatCompactCount(short.like_count ?? 0)} likes
          </span>
        ) : null}
      </div>
    </Link>
  );
}
