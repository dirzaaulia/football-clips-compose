import type { WebPitchPlay } from './WebPitchRadar';
import { mapPitchCoordinates, resolveShotOutcome } from './WebPitchShotMapOverlay';
import { calculateShotXg } from './WebPitchXgHelper';

/** A shot positioned in pitch units (viewBox 0 0 105 68). */
export interface ShotPointNode {
  play: WebPitchPlay;
  isHome: boolean;
  /** Shot origin. */
  dx: number;
  dy: number;
  /** Shot end location (goalmouth target or goal-line fallback). */
  tx: number;
  ty: number;
  outcome: { label: string; color: string; priority: number };
  xg: number;
  /** Marker diameter in px at a ~700px-wide pitch (11-22, grows with xG). */
  size: number;
}

type PositionedPlay = WebPitchPlay & { x_percent: number; y_percent: number };

function isPositionedShot(p: WebPitchPlay): p is PositionedPlay {
  const t = (p.type_text || p.type || '').toLowerCase();
  const txt = (p.text || '').toLowerCase();
  if (t.includes('goal kick') || t.includes('goalkeeper')) return false;
  const isShotLike =
    t.includes('shot') || t.includes('attempt') || t.includes('save') || txt.includes('saved') ||
    (t.includes('goal') && !t.includes('kick'));
  return isShotLike && p.x_percent != null && p.y_percent != null;
}

function toNode(p: PositionedPlay, homeTeam: string): ShotPointNode {
  const isHome =
    p.side === 'home' ? true : p.side === 'away' ? false : Boolean(p.team_name?.toLowerCase().includes(homeTeam.toLowerCase()));
  const { ox, oy } = mapPitchCoordinates(p.x_percent, p.y_percent, false);
  const tx = p.target_x != null ? 2 + (p.target_x / 100) * 101 : isHome ? 102.5 : 2.5;
  const ty = p.target_y != null ? 2 + (p.target_y / 100) * 64 : 34.0;
  const xg = p.xg ?? calculateShotXg(p, isHome);
  const size = Math.max(11, Math.min(22, 9 + xg * 18));
  return { play: p, isHome, dx: ox, dy: oy, tx, ty, outcome: resolveShotOutcome(p), xg, size };
}

/** Fans out shots closer than 2.2 units so overlapping markers stay tappable. */
export function spreadClusteredShots(nodes: ShotPointNode[]): ShotPointNode[] {
  for (let i = 0; i < nodes.length; i++) {
    const cluster = [nodes[i]];
    for (let j = i + 1; j < nodes.length; j++) {
      if (Math.hypot(nodes[i].dx - nodes[j].dx, nodes[i].dy - nodes[j].dy) < 2.2) cluster.push(nodes[j]);
    }
    if (cluster.length < 2) continue;
    cluster.forEach((item, cIdx) => {
      const angle = (2 * Math.PI * cIdx) / cluster.length - Math.PI / 2;
      item.dx = Math.max(3, Math.min(102, item.dx + 1.8 * Math.cos(angle)));
      item.dy = Math.max(4, Math.min(64, item.dy + 1.8 * Math.sin(angle)));
    });
  }
  return nodes;
}

export function buildShotPointNodes(plays: WebPitchPlay[], homeTeam: string): ShotPointNode[] {
  return spreadClusteredShots(plays.filter(isPositionedShot).map((p) => toNode(p, homeTeam)));
}

/** Pitch units per CSS px for a 105-unit-wide pitch rendered at the given width. */
export function unitsPerPx(widthPx: number): number {
  return 105 / Math.max(widthPx, 1);
}

/** Marker radius in pitch units for a fixed on-screen diameter (node.size px, +4 when selected). */
export function markerRadius(node: ShotPointNode, selected: boolean, upp: number): number {
  return ((node.size + (selected ? 4 : 0)) / 2) * upp;
}

/** Slightly curved quadratic path from shot origin to end location. */
export function trajectoryPath(node: ShotPointNode): string {
  const mx = (node.dx + node.tx) / 2;
  const my = (node.dy + node.ty) / 2;
  const bend = 0.06 * Math.hypot(node.tx - node.dx, node.ty - node.dy);
  return `M ${node.dx} ${node.dy} Q ${mx} ${my - bend} ${node.tx} ${node.ty}`;
}
