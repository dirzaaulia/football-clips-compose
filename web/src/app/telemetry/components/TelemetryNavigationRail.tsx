import { Sparkles, Activity, Rss, Bell, BarChart3, Film, KeyRound } from 'lucide-react';
import { TelemetryTab } from '../types';

interface TelemetryNavigationRailProps {
  activeTab: TelemetryTab;
  onTabChange: (tab: TelemetryTab) => void;
}

const NAV_ITEMS: Array<{ id: TelemetryTab; label: string; icon: typeof Sparkles }> = [
  { id: 'highlights', label: 'Highlights', icon: Sparkles },
  { id: 'fixtures', label: 'Fixtures', icon: Activity },
  { id: 'shorts', label: 'Shorts', icon: Film },
  { id: 'websub', label: 'WebSub', icon: Rss },
  { id: 'notifications', label: 'MyClubs & FCM', icon: Bell },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'apikeys', label: 'API Keys', icon: KeyRound },
];

export function TelemetryNavigationRail({ activeTab, onTabChange }: TelemetryNavigationRailProps) {
  return (
    <aside className="w-full lg:w-60 shrink-0">
      <nav
        aria-label="Operations Sections"
        className="bg-[#121316] border border-white/10 rounded-2xl p-2 flex flex-row lg:flex-col gap-1 overflow-x-auto lg:overflow-x-visible"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`w-full text-left px-3 py-2.5 rounded-xl transition flex items-center gap-3 shrink-0 lg:shrink select-none cursor-pointer ${
                isActive
                  ? 'bg-[#DFFF00]/12 text-[#DFFF00] border border-[#DFFF00]/40'
                  : 'text-white/75 hover:bg-white/5 hover:text-white border border-transparent'
              }`}
            >
              <div
                className={`p-1.5 rounded-lg shrink-0 ${
                  isActive ? 'bg-[#DFFF00] text-[#0A0A0C]' : 'bg-white/5 text-white/60'
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <span className="text-xs font-tech font-bold truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
