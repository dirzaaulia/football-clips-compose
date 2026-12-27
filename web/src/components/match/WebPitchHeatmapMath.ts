import { WebPitchPlay } from './WebPitchRadar';
import { HeatmapPointDto } from '@/lib/tactics-client';

export type HeatmapTeamFilter = 'ALL' | 'HOME' | 'AWAY';
type PositionedPlay = WebPitchPlay & { x_percent: number; y_percent: number };

export interface DensityDot {
  key: string;
  x: number;
  y: number;
  isHome: boolean;
  radius: number;
}

export interface ThermalCell {
  key: string;
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
  opacity: number;
}

const GRID_COLS = 12;
const GRID_ROWS = 8;

function isPositioned(p: WebPitchPlay): p is PositionedPlay {
  return p.x_percent != null && p.y_percent != null;
}

function isHomePlay(p: WebPitchPlay, homeTeam: string): boolean {
  return p.side === 'home' || Boolean(p.team_name?.toLowerCase().includes(homeTeam.toLowerCase()));
}

function matchesTeamFilter(p: WebPitchPlay, filter: HeatmapTeamFilter, homeTeam: string, awayTeam: string): boolean {
  const tName = (p.team_name || '').toLowerCase();
  if (filter === 'HOME') return p.side === 'home' || tName.includes(homeTeam.toLowerCase());
  if (filter === 'AWAY') return p.side === 'away' || tName.includes(awayTeam.toLowerCase());
  return true;
}

/** Prefers real tactics heatmap points; falls back to positioned play-by-play events. */
export function buildDensityDots(
  plays: WebPitchPlay[],
  heatmapPoints: HeatmapPointDto[],
  timelineMinute: number,
  filter: HeatmapTeamFilter,
  teams: { home: string; away: string },
): DensityDot[] {
  if (heatmapPoints.length > 0) {
    return heatmapPoints
      .filter((pt) => pt.minute <= timelineMinute)
      .filter((pt) => filter === 'ALL' || (filter === 'HOME' ? pt.side === 'home' : pt.side === 'away'))
      .map((pt, idx) => ({
        key: `hp-${idx}-${pt.minute}`,
        x: pt.x,
        y: pt.y,
        isHome: pt.side === 'home',
        radius: Math.max(6.5, Math.min(12.5, 7 + pt.weight * 3.5)),
      }));
  }
  return plays
    .filter(isPositioned)
    .filter((p) => matchesTeamFilter(p, filter, teams.home, teams.away))
    .map((p) => ({ key: p.id, x: p.x_percent, y: p.y_percent, isHome: isHomePlay(p, teams.home), radius: 9.0 }));
}

/** Counts Zone 14 entries and shots for each side (attacking direction: home left-to-right). */
export function countZone14(plays: WebPitchPlay[], homeTeam: string) {
  const out = { homeEntries: 0, awayEntries: 0, homeShots: 0, awayShots: 0 };
  for (const p of plays.filter(isPositioned)) {
    const t = (p.type_text || p.type || '').toLowerCase();
    const isShot = !t.includes('goal kick') && !t.includes('goalkeeper') && (t.includes('shot') || t.includes('attempt'));
    const inCentralBand = p.y_percent >= 30 && p.y_percent <= 70;
    if (!inCentralBand) continue;
    if (isHomePlay(p, homeTeam) && p.x_percent >= 66 && p.x_percent <= 84) {
      out.homeEntries++;
      if (isShot) out.homeShots++;
    } else if (!isHomePlay(p, homeTeam) && p.x_percent >= 16 && p.x_percent <= 34) {
      out.awayEntries++;
      if (isShot) out.awayShots++;
    }
  }
  return out;
}

function cellDensity(cxPct: number, cyPct: number, dots: DensityDot[]): number {
  let sum = 0;
  for (const d of dots) {
    const dx = (cxPct - d.x) / 14;
    const dy = (cyPct - d.y) / 16;
    const d2 = dx * dx + dy * dy;
    if (d2 < 3.5) sum += 1 / (1 + d2 * 1.4);
  }
  return sum;
}

/** Gaussian-kernel density sampled on a 12x8 grid, normalised and colour-banded. */
export function buildThermalCells(dots: DensityDot[]): ThermalCell[] {
  const grid: number[][] = [];
  let maxVal = 0.001;
  for (let c = 0; c < GRID_COLS; c++) {
    grid.push([]);
    for (let r = 0; r < GRID_ROWS; r++) {
      const sum = cellDensity((c + 0.5) * (100 / GRID_COLS), (r + 0.5) * (100 / GRID_ROWS), dots);
      grid[c].push(sum);
      maxVal = Math.max(maxVal, sum);
    }
  }
  const cellW = 101 / GRID_COLS;
  const cellH = 64 / GRID_ROWS;
  const cells: ThermalCell[] = [];
  grid.forEach((col, c) => col.forEach((value, r) => {
    const norm = Math.min(1, Math.max(0, value / maxVal));
    if (norm < 0.14) return;
    const fill = norm >= 0.72 ? '#EF4444' : norm >= 0.42 ? '#F59E0B' : '#10B981';
    cells.push({ key: `cell-${c}-${r}`, x: 2 + c * cellW, y: 2 + r * cellH, w: cellW + 0.15, h: cellH + 0.15, fill, opacity: 0.18 + norm * 0.48 });
  }));
  return cells;
}

/** Share of activity per third, plus final-third territorial share (flips labels for AWAY). */
export function summarizeThirds(dots: DensityDot[], filter: HeatmapTeamFilter = 'ALL') {
  if (dots.length === 0) return { homeThird: 0, middleThird: 0, awayThird: 0, homeTilt: 50, awayTilt: 50, empty: true };
  const total = dots.length;
  const share = (n: number) => Math.round((n / total) * 100);
  const homeFin = dots.filter((d) => d.isHome && d.x > 66.6).length;
  const awayFin = dots.filter((d) => !d.isHome && d.x < 33.4).length;
  const finTotal = homeFin + awayFin;
  const homeTilt = finTotal > 0 ? Math.round((homeFin / finTotal) * 100) : 50;
  const rawLeft = share(dots.filter((d) => d.x < 33.4).length);
  const middleThird = share(dots.filter((d) => d.x >= 33.4 && d.x <= 66.6).length);
  const rawRight = Math.max(0, 100 - rawLeft - middleThird);
  const isAwayView = filter === 'AWAY';
  return {
    homeThird: isAwayView ? rawRight : rawLeft,
    middleThird,
    awayThird: isAwayView ? rawLeft : rawRight,
    homeTilt,
    awayTilt: 100 - homeTilt,
    empty: false,
  };
}
