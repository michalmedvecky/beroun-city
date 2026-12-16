import { describe, expect, it } from 'vitest';
import { compareWithServer, countVotes, parseBallot } from './recount';

const options = [
  { id: 'a', label: 'Ano' },
  { id: 'b', label: 'Ne' },
];
const entry = (n: number, option: string, ballot: string, instance = 'beroun') => ({
  hash: `h${n}`,
  receivedAt: '2026-12-16T10:00:00.000Z',
  instance,
  choices: [{ option }],
  ballot,
});
const signed = (n: number, instance = 'beroun') =>
  `v1.${instance}.${'m'.repeat(43)}${n}.${'s'.repeat(342)}`;

describe('přepočet hlasů v prohlížeči', () => {
  it('počítá jen platné lístky, každý jednou, a odliší zástupné lístky ze seedu', async () => {
    const votes = [
      entry(1, 'a', signed(1)),
      entry(2, 'a', signed(2)),
      entry(3, 'b', signed(3, 'kralovy-dvur'), 'kralovy-dvur'),
      entry(4, 'b', signed(1)), // the same ballot again
      entry(5, 'b', signed(5)), // bad signature
      entry(6, 'b', 'demo-lístek-abc'),
      entry(7, 'a', 'jen-tak'),
    ];
    const result = await countVotes(
      { options },
      votes,
      async (b) => b.message !== `${'m'.repeat(43)}5`,
    );
    expect(result).toMatchObject({ total: 4, verified: 3, placeholders: 1, rejected: 3 });
    expect(result.options.map((o) => o.votes)).toEqual([2, 2]);
    expect(result.byInstance).toEqual({ beroun: 3, 'kralovy-dvur': 1 });
  });

  it('porovná s výsledkem serveru a řekne, v čem se liší', () => {
    const mine = {
      total: 3,
      options: [
        { id: 'a', label: 'Ano', votes: 2, points: 0 },
        { id: 'b', label: 'Ne', votes: 1, points: 0 },
      ],
    };
    const server = { votes: 3, options: mine.options, byInstance: {}, unverifiable: 0 };
    expect(compareWithServer(mine, server)).toEqual([]);
    const off = { ...server, options: [{ ...mine.options[0]!, votes: 3 }, mine.options[1]!] };
    expect(compareWithServer(mine, off)[0]).toContain('Ano');
  });

  it('rozebere tvar lístku', () => {
    expect(parseBallot(signed(1))?.instance).toBe('beroun');
    expect(parseBallot('demo-lístek-1')).toBeNull();
  });
});
