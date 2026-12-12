/* eslint-disable @typescript-eslint/no-explicit-any */
import type { MatchEvent } from './espn';

function extractCleanPlayerName(ev: any): string {
  const p = ev.play || ev;
  const fromParticipant =
    p.participants?.[0]?.athlete?.displayName ||
    p.participants?.[0]?.athlete?.shortName ||
    p.athletesInvolved?.[0]?.displayName ||
    p.athletesInvolved?.[0]?.shortName ||
    ev.participants?.[0]?.athlete?.displayName ||
    ev.athletesInvolved?.[0]?.displayName;
  if (fromParticipant) return String(fromParticipant).trim();

  const rawText = String(p.shortText || p.text || ev.shortText || ev.text || '');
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
  const p = ev.play || ev;
  const teamId = String(p.team?.id || p.participants?.[0]?.team?.id || ev.team?.id || ev.participants?.[0]?.team?.id || '');
  if (teamId && homeId && teamId === homeId) return 'home';
  if (teamId && awayId && teamId === awayId) return 'away';

  const teamDisplay = String(p.team?.displayName || p.team?.name || ev.team?.displayName || ev.team?.name || '').toLowerCase();
  const hLower = homeName.toLowerCase();
  const aLower = awayName.toLowerCase();
  if (teamDisplay && hLower && (teamDisplay.includes(hLower) || hLower.includes(teamDisplay))) return 'home';
  if (teamDisplay && aLower && (teamDisplay.includes(aLower) || aLower.includes(teamDisplay))) return 'away';

  const rawText = String(p.text || p.shortText || ev.text || ev.shortText || '');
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
): { x: number | null; y: number | null; tx: number | null; ty: number | null; gy: number | null } {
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
    const xPct = isAway ? 100 - pctX : pctX;
    const yPct = isAway ? 100 - pctY : pctY;
    const pctEndX = typeof rawEndX === 'number' ? (isUnitScale && rawEndX <= 1.0 ? rawEndX * 100 : rawEndX) : null;
    const pctEndY = typeof rawEndY === 'number' ? (isUnitScale && rawEndY <= 1.0 ? rawEndY * 100 : rawEndY) : null;
    const tx = pctEndX != null ? (isAway ? 100 - pctEndX : pctEndX) : null;
    const ty = pctEndY != null ? (isAway ? 100 - pctEndY : pctEndY) : null;
    return {
      x: Math.max(2, Math.min(98, xPct)),
      y: Math.max(4, Math.min(96, yPct)),
      tx: tx != null ? Math.max(1, Math.min(99, tx)) : null,
      ty: ty != null ? Math.max(2, Math.min(98, ty)) : null,
      gy: typeof rawGoalY === 'number' ? rawGoalY : null,
    };
  }

  return { x: null, y: null, tx: null, ty: null, gy: null };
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
    const coords = derivePitchCoords(ev, side);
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
