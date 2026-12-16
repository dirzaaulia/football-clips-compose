/**
 * Semantic tones for every Telemetry status, badge and chart so the dashboard stays on the Obsidian palette:
 * ok = Volt, info = cyan, warn = amber, error = red, neutral = white.
 */
export type Tone = 'ok' | 'info' | 'warn' | 'error' | 'neutral';

export const TONE_HEX: Record<Tone, string> = {
  ok: '#DFFF00',
  info: '#38BDF8',
  warn: '#F59E0B',
  error: '#FF2E4D',
  neutral: '#FFFFFF8C',
};

export const TONE_CLASS: Record<Tone, { text: string; bg: string; border: string; dot: string; badge: string }> = {
  ok: {
    text: 'text-[#DFFF00]',
    bg: 'bg-[#DFFF00]/10',
    border: 'border-[#DFFF00]/30',
    dot: 'bg-[#DFFF00]',
    badge: 'bg-[#DFFF00]/10 text-[#DFFF00] border border-[#DFFF00]/30',
  },
  info: {
    text: 'text-[#38BDF8]',
    bg: 'bg-[#38BDF8]/10',
    border: 'border-[#38BDF8]/30',
    dot: 'bg-[#38BDF8]',
    badge: 'bg-[#38BDF8]/10 text-[#38BDF8] border border-[#38BDF8]/30',
  },
  warn: {
    text: 'text-[#F59E0B]',
    bg: 'bg-[#F59E0B]/10',
    border: 'border-[#F59E0B]/30',
    dot: 'bg-[#F59E0B]',
    badge: 'bg-[#F59E0B]/10 text-[#F59E0B] border border-[#F59E0B]/30',
  },
  error: {
    text: 'text-[#FF2E4D]',
    bg: 'bg-[#FF2E4D]/10',
    border: 'border-[#FF2E4D]/30',
    dot: 'bg-[#FF2E4D]',
    badge: 'bg-[#FF2E4D]/10 text-[#FF2E4D] border border-[#FF2E4D]/30',
  },
  neutral: {
    text: 'text-white/70',
    bg: 'bg-white/5',
    border: 'border-white/10',
    dot: 'bg-white/40',
    badge: 'bg-white/5 text-white/70 border border-white/10',
  },
};

/** Ordered series colors for multi-series charts. */
export const CHART_SERIES: readonly string[] = ['#DFFF00', '#38BDF8', '#F59E0B', '#FF2E4D', '#FFFFFF99'];

export function toneForLevel(level: string | undefined): Tone {
  const l = (level || '').toUpperCase();
  if (l === 'SUCCESS' || l === 'OK') return 'ok';
  if (l === 'WARN' || l === 'WARNING') return 'warn';
  if (l === 'ERROR' || l === 'FATAL') return 'error';
  if (l === 'INFO') return 'info';
  return 'neutral';
}
