'use client';

import React, { useState } from 'react';
import { EyeOff, Eye, Check, ShieldAlert } from 'lucide-react';
import { setSpoilerPreference } from '@/hooks/useSpoilerFree';

interface SpoilerEducationDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function SpoilerEducationDialog({
  isOpen,
  onClose,
}: SpoilerEducationDialogProps) {
  const [selectedSpoilerFree, setSelectedSpoilerFree] = useState(true);

  if (!isOpen) return null;

  const handleSave = () => {
    setSpoilerPreference(selectedSpoilerFree);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Scrim */}
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-md transition-opacity animate-in fade-in duration-300"
        onClick={handleSave}
      />

      {/* Modal Dialog Card (Stadium Noir + Volt Lime) */}
      <div
        role="dialog"
        aria-modal="true"
        className="relative z-10 w-full max-w-md bg-[#121316] border border-white/15 rounded-3xl shadow-[0_0_50px_rgba(0,0,0,0.85)] overflow-hidden p-6 sm:p-7 space-y-5 animate-in zoom-in-95 duration-200"
      >
        {/* Top Icon Badge */}
        <div className="flex flex-col items-center text-center space-y-2.5">
          <div className="w-14 h-14 rounded-2xl bg-[#DFFF00]/15 border border-[#DFFF00]/35 flex items-center justify-center text-[#DFFF00] shadow-[0_0_24px_rgba(223,255,0,0.2)]">
            <ShieldAlert className="w-7 h-7 text-[#DFFF00]" />
          </div>
          <div>
            <h2 className="font-scoreboard text-2xl sm:text-3xl font-black text-white uppercase tracking-wider">
              Viewing Preference
            </h2>
            <p className="text-xs font-tech text-white/70 mt-1">
              How would you like to see match scores &amp; highlights?
            </p>
          </div>
        </div>

        {/* Option Cards */}
        <div className="space-y-3">
          {/* Option 1: Spoiler-Free Mode */}
          <div
            onClick={() => setSelectedSpoilerFree(true)}
            className={`p-4 rounded-2xl border transition-all cursor-pointer select-none flex items-start gap-3.5 ${
              selectedSpoilerFree
                ? 'bg-[#DFFF00]/10 border-[#DFFF00] shadow-[0_0_16px_rgba(223,255,0,0.18)]'
                : 'bg-[#0A0A0C] border-white/10 hover:border-white/25'
            }`}
          >
            <div
              className={`p-2 rounded-xl shrink-0 mt-0.5 ${
                selectedSpoilerFree
                  ? 'bg-[#DFFF00] text-[#0A0A0C]'
                  : 'bg-[#1A1C22] text-white/60'
              }`}
            >
              <EyeOff className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-white font-tech">Spoiler-Free Mode</span>
                <span className="text-xs font-tech font-black uppercase px-2 py-0.5 rounded-full bg-[#DFFF00]/15 text-[#DFFF00] border border-[#DFFF00]/40">
                  Recommended
                </span>
              </div>
              <p className="text-xs text-white/70 mt-1 leading-relaxed">
                Scores and thumbnails are blurred until revealed. Watch highlights without knowing the result!
              </p>
            </div>
            {selectedSpoilerFree && (
              <Check className="w-4 h-4 text-[#DFFF00] shrink-0 mt-1" />
            )}
          </div>

          {/* Option 2: Standard Mode */}
          <div
            onClick={() => setSelectedSpoilerFree(false)}
            className={`p-4 rounded-2xl border transition-all cursor-pointer select-none flex items-start gap-3.5 ${
              !selectedSpoilerFree
                ? 'bg-[#DFFF00]/10 border-[#DFFF00] shadow-[0_0_16px_rgba(223,255,0,0.18)]'
                : 'bg-[#0A0A0C] border-white/10 hover:border-white/25'
            }`}
          >
            <div
              className={`p-2 rounded-xl shrink-0 mt-0.5 ${
                !selectedSpoilerFree
                  ? 'bg-[#DFFF00] text-[#0A0A0C]'
                  : 'bg-[#1A1C22] text-white/60'
              }`}
            >
              <Eye className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <span className="text-sm font-bold text-white font-tech block">Standard Mode</span>
              <p className="text-xs text-white/70 mt-1 leading-relaxed">
                Scores and match results are immediately visible for instant check-ins.
              </p>
            </div>
            {!selectedSpoilerFree && (
              <Check className="w-4 h-4 text-[#DFFF00] shrink-0 mt-1" />
            )}
          </div>
        </div>

        {/* CTA Button */}
        <button
          onClick={handleSave}
          className="w-full py-3.5 px-5 rounded-2xl bg-[#DFFF00] hover:bg-[#cbe800] text-[#0A0A0C] font-tech font-black uppercase tracking-wider text-xs shadow-[0_0_20px_rgba(223,255,0,0.3)] transition-all cursor-pointer"
        >
          Save Preference &amp; Continue
        </button>

        <p className="text-xs text-white/60 text-center font-tech">
          You can toggle this at any time in the navigation bar.
        </p>
      </div>
    </div>
  );
}
