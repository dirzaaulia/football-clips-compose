'use client';

import React from 'react';
import { ShoppingBag, Lock } from 'lucide-react';
import { useProStatus } from '@/hooks/useProStatus';
import { useMerchandisePreference } from '@/hooks/useMerchandisePreference';

function merchandiseStatusText(isPro: boolean, enabled: boolean): string {
  if (!isPro) return 'Always active on Free plan • Upgrade to Pro to turn off partner links';
  return enabled ? 'Showing optional broadcaster & jersey links' : 'Partner links hidden';
}

export default function MerchandisePreferenceCard({ onOpenPaywall }: { onOpenPaywall?: () => void }) {
  const isPro = useProStatus();
  const { isMerchandiseEnabled, setMerchandiseEnabled } = useMerchandisePreference();

  const handleAction = () => (isPro ? setMerchandiseEnabled(!isMerchandiseEnabled) : onOpenPaywall?.());

  return (
    <button
      type="button"
      role={isPro ? 'switch' : 'button'}
      aria-checked={isPro ? isMerchandiseEnabled : undefined}
      onClick={handleAction}
      className="w-full text-left p-4 sm:p-5 rounded-2xl bg-[#1A1C22] border border-white/10 hover:border-[#DFFF00]/40 shadow-md flex items-center justify-between gap-4 transition-all cursor-pointer"
    >
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-[#DFFF00]/10 border border-[#DFFF00]/30 flex items-center justify-center shrink-0">
          <ShoppingBag className="w-5 h-5 text-[#DFFF00]" />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-bold text-white font-tech flex items-center gap-2">
            <span>Partner Links &amp; Fan Gear</span>
            {!isPro && (
              <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-[#DFFF00]/15 text-[#DFFF00] border border-[#DFFF00]/30 uppercase">
                Pro Only
              </span>
            )}
          </div>
          <p className="text-xs text-white/65 font-tech leading-snug">{merchandiseStatusText(isPro, isMerchandiseEnabled)}</p>
        </div>
      </div>
      <MerchandiseToggleIndicator isPro={isPro} enabled={isMerchandiseEnabled} />
    </button>
  );
}

function MerchandiseToggleIndicator({ isPro, enabled }: { isPro: boolean; enabled: boolean }) {
  return (
    <div className="shrink-0">
      {isPro ? (
        <span
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
            enabled ? 'bg-[#DFFF00]' : 'bg-white/10'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-[#0A0A0C] transition-transform ${
              enabled ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </span>
      ) : (
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#DFFF00]/15 text-[#DFFF00] border border-[#DFFF00]/40 text-xs font-tech font-bold">
          <Lock className="w-3.5 h-3.5" />
          <span>Unlock</span>
        </span>
      )}
    </div>
  );
}
