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
        color: 'text-[#DFFF00] bg-[#DFFF00]/12 border-[#DFFF00]/35',
      };
    case 'tab_switch':
      return {
        title: `Switched Tab to "${p.tab_name || p.tab || 'Tab'}"`,
        subtitle: undefined,
        Icon: Layers,
        color: 'text-[#38BDF8] bg-[#38BDF8]/10 border-[#38BDF8]/20',
      };
    case 'match_click':
    case 'match_view':
      return {
        title: `Selected Match: ${p.match_title || `${p.home_team || p.home || 'Home'} vs ${p.away_team || p.away || 'Away'}`}`,
        subtitle: p.competition_name ? `Competition: ${p.competition_name}` : (p.match_id ? `Match ID: ${p.match_id}` : undefined),
        Icon: MousePointerClick,
        color: 'text-[#38BDF8] bg-[#38BDF8]/10 border-[#38BDF8]/20',
      };
    case 'video_play':
      return {
        title: `Played Highlight: ${p.match_title || p.video_title || 'Match Video'}`,
        subtitle: p.duration ? `Duration: ${p.duration}s` : (p.video_id ? `Video ID: ${p.video_id}` : undefined),
        Icon: PlayCircle,
        color: 'text-[#DFFF00] bg-[#DFFF00]/10 border-[#DFFF00]/20',
      };
    case 'watch_on_youtube':
      return {
        title: `Tapped "Watch on YouTube"`,
        subtitle: p.video_id ? `Video ID: ${p.video_id}` : undefined,
        Icon: ExternalLink,
        color: 'text-[#F59E0B] bg-[#F59E0B]/10 border-[#F59E0B]/20',
      };
    case 'competition_filter':
      return {
        title: `Filtered Competition: ${p.competition_name || p.competition_id || 'Competition'}`,
        subtitle: undefined,
        Icon: Filter,
        color: 'text-[#38BDF8] bg-[#38BDF8]/10 border-[#38BDF8]/20',
      };
    case 'club_favorite':
    case 'club_follow':
      return {
        title: `${p.action === 'remove' || p.followed === 'false' ? 'Removed' : 'Added'} Favorite Club: ${p.club_name || p.club_id || 'Club'}`,
        subtitle: undefined,
        Icon: Heart,
        color: 'text-[#FF2E4D] bg-[#FF2E4D]/10 border-[#FF2E4D]/20',
      };
    case 'session_start':
      return {
        title: `App Session Launched`,
        subtitle: p.app_version ? `Version: ${p.app_version}` : undefined,
        Icon: Sparkles,
        color: 'text-[#DFFF00] bg-[#DFFF00]/10 border-[#DFFF00]/20',
      };
    case 'date_filter':
      return {
        title: `Changed Fixture Date: ${p.date || 'selected date'}`,
        subtitle: undefined,
        Icon: Calendar,
        color: 'text-[#38BDF8] bg-[#38BDF8]/10 border-[#38BDF8]/20',
      };
    case 'ad_filled_native':
      return {
        title: `Native Ad Filled (${p.placement || 'feed'})`,
        subtitle: p.format ? `Format: ${p.format}` : undefined,
        Icon: Megaphone,
        color: 'text-white/60 bg-white/5 border-white/10',
      };
    case 'device_heartbeat':
      return {
        title: `Device App Sync Heartbeat`,
        subtitle: p.app_version ? `App v${p.app_version} active` : 'Background device check-in',
        Icon: Smartphone,
        color: 'text-[#38BDF8] bg-[#38BDF8]/10 border-[#38BDF8]/20',
      };
    default:
      return {
        title: ev.event_name.replace(/_/g, ' '),
        subtitle: Object.keys(p).length > 0 ? JSON.stringify(p) : undefined,
        Icon: Activity,
        color: 'text-white/60 bg-[#1A1C22] border-white/10',
      };
  }
}
