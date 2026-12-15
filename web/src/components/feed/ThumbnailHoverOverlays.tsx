import React from 'react';
import { Play } from 'lucide-react';

/** LIVE badge plus the hover play glyph shown over a 16:9 highlight thumbnail. */
export default function ThumbnailHoverOverlays({ isLive }: { isLive: boolean }) {
  return (
    <>
      {isLive && (
        <div className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-black/85 backdrop-blur-md font-tech text-xs text-[#DFFF00] font-mono font-bold border border-[#DFFF00]/40 shadow-sm flex items-center gap-1.5 z-10 pointer-events-none">
          <span className="w-1.5 h-1.5 rounded-full bg-[#DFFF00] animate-pulse" />
          <span>LIVE</span>
        </div>
      )}

      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
        <div className="w-12 h-12 rounded-full bg-[#DFFF00] flex items-center justify-center text-[#0A0A0C] shadow-[0_0_20px_rgba(223,255,0,0.7)] transform scale-90 group-hover:scale-100 transition-transform">
          <Play className="w-5 h-5 ml-0.5 fill-[#0A0A0C]" />
        </div>
      </div>
    </>
  );
}
