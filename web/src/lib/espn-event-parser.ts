/* eslint-disable @typescript-eslint/no-explicit-any */
import type { MatchEvent } from './espn';

function extractCleanPlayerName(ev: any): string {
  const fromParticipant = ev.participants?.[0]?.athlete?.displayName || ev.participants?.[0]?.athlete?.shortName;
  if (fromParticipant) return String(fromParticipant).trim();

  const rawText = String(ev.shortText || ev.text || '');
  const goalMatch = rawText.match(/\.\s*([A-ZÀ-Ž][a-zA-ZÀ-ž'.\-\s]{1,32}?)\s*\(/);
  if (goalMatch?.[1]) return goalMatch[1].trim();

  const cardMatch = rawText.match(/^([A-ZÀ-Ž][a-zA-ZÀ-ž'.\-\s]{1,32}?)\s*\(/);
  if (cardMatch?.[1]) return cardMatch[1].trim();

  return '';
}

function resolveEventSide(
  ev: any,
  homeId: string,
  awayId: string,
  homeName: string,
  awayName: string,
): 'home' | 'away' | null {
  const teamId = String(ev.team?.id || ev.participants?.[0]?.team?.id || '');
  if (teamId && homeId && teamId === homeId) return 'home';
  if (teamId && awayId && teamId === awayId) return 'away';

  const teamDisplay = String(ev.team?.displayName || ev.team?.name || '').toLowerCase();
  const hLower = homeName.toLowerCase();
  const aLower = awayName.toLowerCase();
  if (teamDisplay && hLower && (teamDisplay.includes(hLower) || hLower.includes(teamDisplay))) return 'home';
  if (teamDisplay && aLower && (teamDisplay.includes(aLower) || aLower.includes(teamDisplay))) return 'away';

  const rawText = String(ev.text || ev.shortText || '');
  const parenTeams = Array.from(rawText.matchAll(/\(([^)]+)\)/g)).map((m) => m[1].toLowerCase());
  for (const pt of parenTeams) {
    if (hLower && (pt.includes(hLower) || hLower.includes(pt))) return 'home';
    if (aLower && (pt.includes(aLower) || aLower.includes(pt))) return 'away';
  }
  return null;
}

function derivePitchCoords(
  ev: any,
  side: 'home' | 'away' | null,
  typeText: string,
  idx: number,
): { x: number; y: number; tx: number | null; ty: number | null; gy: number | null } {
  const p = ev.play || ev;
  const rawX = p.fieldPositionX ?? ev.coordinate?.x;
  const rawY = p.fieldPositionY ?? ev.coordinate?.y;
  const rawEndX = p.fieldPosition2X;
  const rawEndY = p.fieldPosition2Y;
  const rawGoalY = p.goalPositionY;

  if (typeof rawX === 'number' && typeof rawY === 'number' && (rawX > 0 || rawY > 0)) {
    const isUnitScale = rawX <= 1.0 && rawY <= 1.0;
    const pctX = isUnitScale ? rawX * 100 : rawX;
    const pctY = isUnitScale ? rawY * 100 : rawY;
    const isAway = side === 'away';
    const normX = isAway ? (100 - pctX) / 100 : pctX / 100;
    const normY = isAway ? (100 - pctY) / 100 : pctY / 100;
    const pctEndX = typeof rawEndX === 'number' ? (isUnitScale && rawEndX <= 1.0 ? rawEndX * 100 : rawEndX) : null;
    const pctEndY = typeof rawEndY === 'number' ? (isUnitScale && rawEndY <= 1.0 ? rawEndY * 100 : rawEndY) : null;
    const tx = pctEndX != null ? (isAway ? (100 - pctEndX) / 100 : pctEndX / 100) : null;
    const ty = pctEndY != null ? (isAway ? (100 - pctEndY) / 100 : pctEndY / 100) : null;
    return {
      x: Math.max(0.02, Math.min(0.98, normX)),
      y: Math.max(0.04, Math.min(0.96, normY)),
      tx: tx != null ? Math.max(0.01, Math.min(0.99, tx)) : null,
      ty: ty != null ? Math.max(0.02, Math.min(0.98, ty)) : null,
      gy: typeof rawGoalY === 'number' ? rawGoalY : null,
    };
  }

  const isHome = side !== 'away';
  const t = typeText.toLowerCase();
  const spread = ((idx * 19 + 7) % 100) / 100;
  const ySpread = 0.2 + (((idx * 31 + 11) % 60) / 100);

  if (t.includes('goal') && !t.includes('kick')) {
    const x = isHome ? 0.86 + spread * 0.08 : 0.14 - spread * 0.08;
    const y = 0.34 + (spread - 0.5) * 0.24;
    return { x, y, tx: isHome ? 0.98 : 0.02, ty: 0.5, gy: 50 };
  }
  if (t.includes('shot') || t.includes('attempt') || t.includes('saved') || t.includes('miss')) {
    const x = isHome ? 0.76 + spread * 0.14 : 0.24 - spread * 0.14;
    return { x, y: ySpread, tx: isHome ? 0.97 : 0.03, ty: 0.45 + (spread - 0.5) * 0.15, gy: 50 };
  }
  if (t.includes('corner')) {
    return { x: isHome ? 0.96 : 0.04, y: idx % 2 === 0 ? 0.06 : 0.94, tx: isHome ? 0.88 : 0.12, ty: 0.5, gy: null };
  }
  if (t.includes('sub')) {
    return { x: 0.5, y: 0.92, tx: null, ty: null, gy: null };
  }
  const x = isHome ? 0.35 + spread * 0.45 : 0.65 - spread * 0.45;
  return { x, y: ySpread, tx: null, ty: null, gy: null };
}

export function parseEspnEvents(
  rawEvents: any[],
  homeId: string,
  awayId: string,
  homeName: string,
  awayName: string,
): MatchEvent[] {
  return rawEvents.map((ev: any, idx: number) => {
    const typeText = String(ev.play?.type?.text || ev.type?.text || 'Event');
    const isScoring = Boolean(
      ev.play?.scoringPlay ||
        ev.scoringPlay ||
        (typeText.toLowerCase().includes('goal') &&
          !typeText.toLowerCase().includes('kick') &&
          !typeText.toLowerCase().includes('attempt')),
    );
    const side = resolveEventSide(ev, homeId, awayId, homeName, awayName);
    const coords = derivePitchCoords(ev, side, typeText, idx);
    const cleanPlayer = extractCleanPlayerName(ev);
    const pList = ev.play?.participants || ev.participants || [];
    const assistPlayer = pList[1]?.athlete?.displayName || null;
    const sec = ev.play?.clock?.value ?? ev.time?.value ?? ev.clock?.value;

    return {
      id: String(ev.play?.id || ev.id || idx),
      type: typeText,
      type_text: typeText,
      clock: ev.play?.clock?.displayValue || ev.clock?.displayValue || ev.time?.displayValue || '',
      period: ev.play?.period?.number || ev.period?.number,
      side,
      scoring_play: isScoring,
      player: cleanPlayer,
      assist: assistPlayer,
      text: ev.play?.text || ev.text || ev.shortText || typeText,
      x_coord: coords.x,
      y_coord: coords.y,
      target_x: coords.tx,
      target_y: coords.ty,
      goal_position_y: coords.gy,
      seconds: typeof sec === 'number' ? sec : null,
    };
  });
}
