'use client';

import React from 'react';
import { Bell, Film, PlayCircle, Trophy, X, ShieldAlert } from 'lucide-react';

interface NotificationOptInModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEnable: () => void;
  isDenied?: boolean;
}

export default function NotificationOptInModal({
  isOpen,
  onClose,
  onEnable,
  isDenied = false
}: NotificationOptInModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md bg-[#121316] border border-white/15 rounded-3xl shadow-2xl p-6 overflow-hidden">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-xl text-white/60 hover:text-white hover:bg-white/10 transition cursor-pointer"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header Icon */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-14 h-14 rounded-full bg-[#DFFF00]/10 border border-[#DFFF00]/30 flex items-center justify-center mb-3">
            {isDenied ? (
              <ShieldAlert className="w-7 h-7 text-amber-400" />
            ) : (
              <Bell className="w-7 h-7 text-[#DFFF00]" />
            )}
          </div>
          <h2 className="font-scoreboard text-2xl uppercase tracking-wider text-white">
            {isDenied ? 'Notifications Are Blocked' : 'Never Miss a Match Moment'}
          </h2>
          <p className="text-xs text-white/75 font-tech mt-1 max-w-xs leading-relaxed">
            {isDenied
              ? 'Your browser currently blocks alerts. Click the lock/tune icon in your address bar to allow notifications.'
              : 'Receive real-time match and highlight alerts for your favorite clubs in this browser.'}
          </p>
        </div>

        {/* Feature List */}
        {!isDenied && (
          <div className="space-y-3 mb-6">
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#1A1C22] border border-white/10">
              <div className="w-9 h-9 rounded-xl bg-[#DFFF00]/15 flex items-center justify-center shrink-0">
                <PlayCircle className="w-4 h-4 text-[#DFFF00]" />
              </div>
              <div className="text-left">
                <h4 className="text-xs font-bold text-white font-tech">Kickoff &amp; Full-Time Alerts</h4>
                <p className="text-xs text-white/70">Get notified 30m before kickoff and at final whistle.</p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#1A1C22] border border-white/10">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 flex items-center justify-center shrink-0">
                <Trophy className="w-4 h-4 text-amber-400" />
              </div>
              <div className="text-left">
                <h4 className="text-xs font-bold text-white font-tech">Live Goal Updates</h4>
                <p className="text-xs text-white/70">Instant notification when your saved club scores.</p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#1A1C22] border border-white/10">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/15 flex items-center justify-center shrink-0">
                <Film className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-left">
                <h4 className="text-xs font-bold text-white font-tech">Official Video Highlights</h4>
                <p className="text-xs text-white/70">Stream broadcast highlight packages the second they drop.</p>
              </div>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col gap-2">
          {!isDenied ? (
            <button
              onClick={onEnable}
              className="w-full py-2.5 px-4 bg-[#DFFF00] hover:brightness-95 text-[#0A0A0C] font-black text-sm rounded-xl shadow-[0_0_20px_rgba(223,255,0,0.25)] transition cursor-pointer"
            >
              Turn On Club Alerts
            </button>
          ) : (
            <button
              onClick={onClose}
              className="w-full py-2.5 px-4 bg-[#1A1C22] hover:bg-white/10 border border-white/10 text-white font-bold text-sm rounded-xl transition cursor-pointer"
            >
              Understood
            </button>
          )}

          <button
            onClick={onClose}
            className="w-full py-2 px-4 text-white/60 hover:text-white text-xs font-tech font-semibold transition cursor-pointer"
          >
            {isDenied ? 'Close' : 'Maybe Later'}
          </button>
        </div>
      </div>
    </div>
  );
}
