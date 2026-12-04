'use client';

import React, { useSyncExternalStore } from 'react';
import { Bell } from 'lucide-react';
import {
  readNotificationPrefs,
  setNotificationPref,
  subscribeNotificationPrefs,
  type NotificationPrefsMap,
} from '@/lib/firebase/notificationPrefs';

interface NotificationToggleItemProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: (nextValue: boolean) => void;
}

function NotificationToggleItem({
  label,
  description,
  checked,
  onChange,
}: NotificationToggleItemProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex items-center justify-between p-3.5 rounded-xl bg-[#121316] border border-white/10 hover:border-[#DFFF00]/40 transition-all text-left cursor-pointer group"
    >
      <div className="min-w-0 pr-3">
        <div className="text-xs font-bold text-white font-tech group-hover:text-[#DFFF00] transition-colors">
          {label}
        </div>
        <div className="text-[11px] text-white/50 truncate font-tech">{description}</div>
      </div>
      <div
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
          checked ? 'bg-[#DFFF00]' : 'bg-white/10'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-[#0A0A0C] transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-1'
          }`}
        />
      </div>
    </button>
  );
}

const SERVER_SNAPSHOT: NotificationPrefsMap = {
  notif_hl: true,
  notif_ko: true,
  notif_goals: true,
  notif_ft: true,
};

let cachedPrefsJson = '';
let cachedPrefs: NotificationPrefsMap = SERVER_SNAPSHOT;

function getClientPrefsSnapshot(): NotificationPrefsMap {
  const next = readNotificationPrefs();
  const nextJson = JSON.stringify(next);
  if (nextJson !== cachedPrefsJson) {
    cachedPrefsJson = nextJson;
    cachedPrefs = next;
  }
  return cachedPrefs;
}

export default function SettingsNotificationCard({ compact = false }: { compact?: boolean }) {
  const prefs = useSyncExternalStore(
    subscribeNotificationPrefs,
    getClientPrefsSnapshot,
    () => SERVER_SNAPSHOT,
  );

  return (
    <div className={`${compact ? 'p-3.5 rounded-xl bg-[#1A1C22]/90 space-y-2.5' : 'p-4 sm:p-5 rounded-2xl bg-[#1A1C22] space-y-4'} border border-white/10 shadow-md`}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={`${compact ? 'w-8 h-8' : 'w-10 h-10'} rounded-xl bg-[#DFFF00]/10 border border-[#DFFF00]/30 flex items-center justify-center shrink-0`}>
            <Bell className={`${compact ? 'w-4 h-4' : 'w-5 h-5'} text-[#DFFF00]`} />
          </div>
          <div>
            <h3 className={`${compact ? 'text-xs sm:text-sm' : 'text-sm'} font-bold text-white font-tech`}>
              Match &amp; Highlight Notifications
            </h3>
            {!compact && (
              <p className="text-xs text-white/60 font-tech">
                Real-time alerts tailored for your selected favorite clubs
              </p>
            )}
          </div>
        </div>
        <span className="hidden sm:inline-flex px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-[10px] font-tech font-bold text-white/70 uppercase tracking-wider">
          Push Topics
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-white/10">
        <NotificationToggleItem
          label="Highlights Ready"
          description="Instant alert when official match video is linked"
          checked={prefs.notif_hl}
          onChange={(val) => setNotificationPref('notif_hl', val)}
        />
        <NotificationToggleItem
          label="Kickoff Imminent (15m)"
          description="Pre-match reminder before your club kicks off"
          checked={prefs.notif_ko}
          onChange={(val) => setNotificationPref('notif_ko', val)}
        />
        <NotificationToggleItem
          label="Live Goal Alerts"
          description="Real-time score updates during active matches"
          checked={prefs.notif_goals}
          onChange={(val) => setNotificationPref('notif_goals', val)}
        />
        <NotificationToggleItem
          label="Full Time Result"
          description="Final whistle score summary for followed clubs"
          checked={prefs.notif_ft}
          onChange={(val) => setNotificationPref('notif_ft', val)}
        />
      </div>
    </div>
  );
}
