import React from 'react';

interface ArticleTacticalBannerProps {
  slug: string;
  category: string;
  relatedLeague: string;
  title: string;
}

function hashSlug(slug: string): number {
  let h = 0;
  for (let i = 0; i < slug.length; i++) {
    h = (h * 31 + slug.charCodeAt(i)) % 997;
  }
  return Math.abs(h);
}

const FORMATION_PRESETS: Array<Array<[number, number]>> = [
  [[140, 150], [220, 75], [220, 150], [220, 225], [330, 110], [330, 190], [450, 60], [450, 120], [450, 180], [450, 240]],
  [[140, 150], [230, 65], [215, 125], [215, 175], [230, 235], [335, 105], [335, 195], [430, 90], [470, 150], [430, 210]],
  [[140, 150], [225, 85], [210, 150], [225, 215], [320, 65], [340, 130], [340, 170], [320, 235], [445, 115], [445, 185]],
  [[140, 150], [220, 70], [220, 125], [220, 175], [220, 230], [325, 150], [385, 95], [385, 205], [455, 120], [455, 180]],
];

export default function ArticleTacticalBanner({
  slug,
  category,
  relatedLeague,
  title,
}: ArticleTacticalBannerProps) {
  const seed = hashSlug(slug);
  const nodes = FORMATION_PRESETS[seed % FORMATION_PRESETS.length];
  const zoneOffset = (seed % 3) * 14;

  return (
    <div
      className="relative w-full h-56 sm:h-72 rounded-2xl overflow-hidden border border-white/10 bg-[#0B0C10] shadow-xl select-none"
      role="img"
      aria-label={`Tactical spatial diagram for ${title}`}
    >
      <svg
        viewBox="0 0 600 300"
        className="w-full h-full object-cover"
        preserveAspectRatio="xMidYMid slice"
      >
        {/* Obsidian alternating turf bands */}
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
          <rect
            key={i}
            x={i * 60}
            y={0}
            width={60}
            height={300}
            fill={i % 2 === 0 ? '#0B0C10' : '#111318'}
          />
        ))}

        {/* Pitch lines */}
        <rect x={24} y={20} width={552} height={260} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth={1.5} />
        <line x1={300} y1={20} x2={300} y2={280} stroke="rgba(255,255,255,0.2)" strokeWidth={1.5} />
        <circle cx={300} cy={150} r={42} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth={1.5} />
        <rect x={24} y={78} width={86} height={144} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth={1.5} />
        <rect x={490} y={78} width={86} height={144} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth={1.5} />

        {/* Zone 14 Danger Corridor */}
        <rect
          x={404}
          y={94}
          width={86}
          height={112}
          fill="rgba(223,255,0,0.05)"
          stroke="rgba(223,255,0,0.35)"
          strokeDasharray="5 4"
          strokeWidth={1.5}
        />

        {/* Passing vectors */}
        <path
          d={`M ${nodes[4][0]} ${nodes[4][1]} Q 395 ${110 + zoneOffset} ${nodes[8][0]} ${nodes[8][1]}`}
          fill="none"
          stroke="#DFFF00"
          strokeWidth={2}
          strokeDasharray="6 4"
          opacity={0.75}
        />
        <path
          d={`M ${nodes[5][0]} ${nodes[5][1]} Q 390 ${185 - zoneOffset} ${nodes[9][0]} ${nodes[9][1]}`}
          fill="none"
          stroke="#38BDF8"
          strokeWidth={1.75}
          opacity={0.65}
        />

        {/* Formation nodes */}
        {nodes.map(([x, y], idx) => (
          <g key={idx}>
            <circle
              cx={x}
              cy={y}
              r={idx >= 6 ? 7 : 6}
              fill={idx >= 6 ? '#DFFF00' : idx === 0 ? '#38BDF8' : '#E3E2E6'}
              stroke="#0B0C10"
              strokeWidth={2}
            />
          </g>
        ))}
      </svg>

      {/* Analytical HUD Overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0C]/90 via-transparent to-[#0A0A0C]/40 pointer-events-none" />
      <div className="absolute top-3 left-4 flex items-center gap-2">
        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-tech font-bold uppercase tracking-wider bg-[#DFFF00]/15 text-[#DFFF00] border border-[#DFFF00]/30">
          {category}
        </span>
        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-tech font-bold uppercase tracking-wider bg-black/60 text-white/80 border border-white/10">
          {relatedLeague}
        </span>
      </div>
      <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-[11px] font-tech text-white/70">
        <span>ZONE 14 SPATIAL MODEL • TACTICAL LAB</span>
        <span className="text-[#DFFF00] font-bold">ORIGINAL EDITORIAL DOSSIER</span>
      </div>
    </div>
  );
}
