/**
 * Contrast & Distinctness Guard Utility for Dark Mode UI
 * Ensures club kit colors remain legible on dark surfaces AND clearly distinct between Home and Away.
 */

function parseRgb(hex: string): [number, number, number] | null {
  let clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    clean = clean.split('').map((c) => c + c).join('');
  }
  if (clean.length !== 6) return null;
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  if (isNaN(r) || isNaN(g) || isNaN(b)) return null;
  return [r, g, b];
}

function rgbDistance(hexA: string, hexB: string): number {
  const a = parseRgb(hexA);
  const b = parseRgb(hexB);
  if (!a || !b) return 255;
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

export function ensureLegibleHex(
  hex: string | null | undefined,
  fallbackHex: string = '#7098F8',
): string {
  if (!hex) return fallbackHex;
  const rgb = parseRgb(hex);
  if (!rgb) return fallbackHex;
  const [r, g, b] = rgb;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  if (lum < 0.22) {
    const factor = 2.4;
    const nr = Math.min(255, Math.max(65, Math.round(r * factor + 55)));
    const ng = Math.min(255, Math.max(65, Math.round(g * factor + 55)));
    const nb = Math.min(255, Math.max(65, Math.round(b * factor + 55)));
    return `#${nr.toString(16).padStart(2, '0')}${ng.toString(16).padStart(2, '0')}${nb.toString(16).padStart(2, '0')}`;
  }
  const clean = hex.trim().replace(/^#/, '');
  return `#${clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean}`;
}

const CONTRAST_ALTERNATIVES = ['#38BDF8', '#F59E0B', '#DFFF00', '#FB7185'];

export function getContrastTextColor(hex: string | null | undefined): string {
  const rgb = hex ? parseRgb(hex) : null;
  if (!rgb) return '#FFFFFF';
  const lum = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
  return lum >= 0.55 ? '#0A0A0C' : '#FFFFFF';
}

export function resolveDistinctTeamColors(
  homeHex: string | null | undefined,
  awayHex: string | null | undefined,
): { homeColor: string; awayColor: string } {
  const homeColor = ensureLegibleHex(homeHex, '#DFFF00');
  const candidateAway = ensureLegibleHex(awayHex, '#38BDF8');
  if (rgbDistance(homeColor, candidateAway) >= 115) {
    return { homeColor, awayColor: candidateAway };
  }
  const awayColor =
    CONTRAST_ALTERNATIVES.find((alt) => rgbDistance(homeColor, alt) >= 140) || '#38BDF8';
  return { homeColor, awayColor };
}
