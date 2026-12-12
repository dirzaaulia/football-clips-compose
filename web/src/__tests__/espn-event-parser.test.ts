import { describe, expect, it } from 'vitest';
import { parseEspnEvents } from '../lib/espn-event-parser';

describe('parseEspnEvents', () => {
  it('unwraps nested ev.play from ESPN commentary for scorer name and team side', () => {
    const raw = [
      {
        play: {
          id: 'goal-1',
          clock: { displayValue: "23'", value: 1380 },
          period: { number: 1 },
          scoringPlay: true,
          type: { text: 'Goal' },
          team: { id: '359', displayName: 'Arsenal' },
          participants: [{ athlete: { displayName: 'Bukayo Saka' } }],
          text: 'Goal! Arsenal 1, Chelsea 0. Bukayo Saka (Arsenal) left footed shot.',
        },
      },
      {
        id: 'goal-2',
        clock: { displayValue: "67'", value: 4020 },
        period: { number: 2 },
        scoringPlay: true,
        type: { text: 'Goal' },
        team: { id: '363', displayName: 'Chelsea' },
        athletesInvolved: [{ displayName: 'Cole Palmer' }],
        text: 'Goal! Arsenal 1, Chelsea 1. Cole Palmer (Chelsea) right footed shot.',
      },
    ];

    const parsed = parseEspnEvents(raw, '359', '363', 'Arsenal', 'Chelsea');
    expect(parsed).toHaveLength(2);
    expect(parsed[0]).toMatchObject({
      player: 'Bukayo Saka',
      side: 'home',
      clock: "23'",
      scoring_play: true,
    });
    expect(parsed[1]).toMatchObject({
      player: 'Cole Palmer',
      side: 'away',
      clock: "67'",
      scoring_play: true,
    });
  });
});
