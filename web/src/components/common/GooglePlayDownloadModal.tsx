'use client';

import React, { useEffect } from 'react';
import Image from 'next/image';
import { X, Sparkles, Bell, EyeOff, ShieldCheck, QrCode } from 'lucide-react';
import GooglePlayBadge from './GooglePlayBadge';

const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.dirzaaulia.footballclips';
const QR_API_URL = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(PLAY_STORE_URL)}&bgcolor=10-14-18&color=ffffff&margin=2`;

interface GooglePlayDownloadModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function GooglePlayDownloadModal({
  isOpen,
  onClose,
}: GooglePlayDownloadModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-lg rounded-3xl bg-[#121316] border border-white/15 shadow-[0_0_60px_rgba(0,0,0,0.85)] p-6 sm:p-8 space-y-6 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Ambient Volt Lime Lighting */}
        <div className="absolute -top-24 -right-24 w-60 h-60 bg-[#DFFF00]/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-60 h-60 bg-[#DFFF00]/5 rounded-full blur-3xl pointer-events-none" />

        {/* Header Row */}
        <div className="flex items-start justify-between relative z-10">
          <div className="flex items-center gap-3.5">
            <div className="relative w-12 h-12 rounded-2xl overflow-hidden border border-[#DFFF00]/35 bg-[#0A0A0C] shadow-lg shrink-0">
              <Image
                src="/app_icon.png"
                alt="Football Highlights & Clips"
                width={48}
                height={48}
                className="object-cover"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-tech font-black uppercase tracking-wider text-[#DFFF00] bg-[#DFFF00]/10 px-2.5 py-0.5 rounded-full border border-[#DFFF00]/35">
                  Official Android App
                </span>
                <span className="text-xs font-bold text-white/60">v3.1</span>
              </div>
              <h3 className="font-scoreboard text-xl uppercase tracking-wider text-white mt-1">
                Football Highlights &amp; Clips
              </h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Feature Highlights Grid */}
        <div className="grid grid-cols-2 gap-3 relative z-10">
          <div className="p-3.5 rounded-2xl bg-[#0A0A0C] border border-white/10 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-white font-tech">
              <Sparkles className="w-3.5 h-3.5 text-[#DFFF00]" />
              <span>Match Highlights</span>
            </div>
            <p className="text-xs text-white/70">Ad-free player with club &amp; league highlights.</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#0A0A0C] border border-white/10 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-white font-tech">
              <Bell className="w-3.5 h-3.5 text-amber-400" />
              <span>Instant Goal Alerts</span>
            </div>
            <p className="text-xs text-white/70">Live score push notifications for your clubs.</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#0A0A0C] border border-white/10 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-white font-tech">
              <EyeOff className="w-3.5 h-3.5 text-emerald-400" />
              <span>Spoiler-Free Mode</span>
            </div>
            <p className="text-xs text-white/70">Hide scores and blur thumbnails until ready.</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#0A0A0C] border border-white/10 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-white font-tech">
              <ShieldCheck className="w-3.5 h-3.5 text-[#DFFF00]" />
              <span>Google Play Verified</span>
            </div>
            <p className="text-xs text-white/70">Strict privacy &amp; optimized background sync.</p>
          </div>
        </div>

        {/* Dual Mode: QR Code for Desktop, 1-Tap button for Mobile */}
        <div className="p-4 rounded-2xl bg-[#0A0A0C] border border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 relative z-10">
          <div className="space-y-2 text-center sm:text-left">
            <span className="text-xs font-bold text-white/80 font-tech">Scan QR or tap to download:</span>
            <div>
              <GooglePlayBadge height={44} />
            </div>
          </div>

          {/* Desktop QR Code */}
          <div className="flex flex-col items-center gap-1.5 shrink-0 p-2.5 bg-[#121316] rounded-xl border border-white/10">
            <Image
              src={QR_API_URL}
              alt="Scan to download on Google Play"
              width={96}
              height={96}
              className="rounded-lg"
              unoptimized
            />
            <span className="text-xs font-bold text-white/70 flex items-center gap-1">
              <QrCode className="w-3 h-3" />
              Scan with camera
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
