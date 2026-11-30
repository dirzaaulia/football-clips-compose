import {
  Eye,
  Layers,
  MousePointerClick,
  PlayCircle,
  ExternalLink,
  Filter,
  Heart,
  Sparkles,
  Calendar,
  Activity,
  Megaphone,
  Smartphone,
} from 'lucide-react';
import { UserAnalyticsEvent } from '../../types';

export function formatEventNarrative(ev: UserAnalyticsEvent) {
  const p = ev.payload || {};
  switch (ev.event_name) {
    case 'screen_view':
      return {
        title: `Viewed ${p.screen_name || 'Screen'}`,
        subtitle: p.tab ? `Tab: ${p.tab}` : undefined,
        Icon: Eye,
        color: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
      };
    case 'tab_switch':
      return {
        title: `Switched Tab to "${p.tab_name || p.tab || 'Tab'}"`,
        subtitle: undefined,
        Icon: Layers,
        color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
      };
    case 'match_click':
    case 'match_view':
      return {
        title: `Selected Match: ${p.match_title || `${p.home_team || p.home || 'Home'} vs ${p.away_team || p.away || 'Away'}`}`,
        subtitle: p.competition_name ? `Competition: ${p.competition_name}` : (p.match_id ? `Match ID: ${p.match_id}` : undefined),
        Icon: MousePointerClick,
        color: 'text-purple-400 bg-purple-500/10 border-purple-500/20',
      };
    case 'video_play':
      return {
        title: `Played Highlight: ${p.match_title || p.video_title || 'Match Video'}`,
        subtitle: p.duration ? `Duration: ${p.duration}s` : (p.video_id ? `Video ID: ${p.video_id}` : undefined),
        Icon: PlayCircle,
        color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
      };
    case 'watch_on_youtube':
      return {
        title: `Tapped "Watch on YouTube"`,
        subtitle: p.video_id ? `Video ID: ${p.video_id}` : undefined,
        Icon: ExternalLink,
        color: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
      };
    case 'competition_filter':
      return {
        title: `Filtered Competition: ${p.competition_name || p.competition_id || 'Competition'}`,
        subtitle: undefined,
        Icon: Filter,
        color: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
      };
    case 'club_favorite':
    case 'club_follow':
      return {
        title: `${p.action === 'remove' || p.followed === 'false' ? 'Removed' : 'Added'} Favorite Club: ${p.club_name || p.club_id || 'Club'}`,
        subtitle: undefined,
        Icon: Heart,
        color: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
      };
    case 'session_start':
      return {
        title: `App Session Launched`,
        subtitle: p.app_version ? `Version: ${p.app_version}` : undefined,
        Icon: Sparkles,
        color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
      };
    case 'date_filter':
      return {
        title: `Changed Fixture Date: ${p.date || 'selected date'}`,
        subtitle: undefined,
        Icon: Calendar,
        color: 'text-teal-400 bg-teal-500/10 border-teal-500/20',
      };
    case 'ad_filled_native':
      return {
        title: `Native Ad Filled (${p.placement || 'feed'})`,
        subtitle: p.format ? `Format: ${p.format}` : undefined,
        Icon: Megaphone,
        color: 'text-slate-400 bg-slate-800/70 border-slate-700',
      };
    case 'device_heartbeat':
      return {
        title: `Device App Sync Heartbeat`,
        subtitle: p.app_version ? `App v${p.app_version} active` : 'Background device check-in',
        Icon: Smartphone,
        color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
      };
    default:
      return {
        title: ev.event_name.replace(/_/g, ' '),
        subtitle: Object.keys(p).length > 0 ? JSON.stringify(p) : undefined,
        Icon: Activity,
        color: 'text-slate-400 bg-slate-800 border-slate-700',
      };
  }
}
