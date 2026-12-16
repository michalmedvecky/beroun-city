import type { RecordItem } from '@beroun/records';
import { describe, expect, it } from 'vitest';
import { groupCases } from './cases';
import { buildQuestions, searchQuestions } from './questions';

function item(
  hash: string,
  type: string,
  body: Record<string, unknown>,
  extra: { author?: string; at?: string; actingFor?: string; expiresAt?: string | null } = {},
): RecordItem {
  return {
    hash,
    record: {
      $type: type,
      instance: 'beroun',
      author: extra.author ?? 'did:demo:a',
      deviceKey: 'k',
      createdAt: extra.at ?? '2026-12-16T10:00:00.000Z',
      expiresAt: extra.expiresAt ?? null,
      visibility: 'public',
      body,
      sig: 's',
      ...(extra.actingFor ? { actingFor: extra.actingFor } : {}),
    },
    instance: 'beroun',
    instanceName: 'Beroun',
    receivedAt: extra.at ?? '2026-12-16T10:00:00.000Z',
    validFrom: null,
    checkpoint: null,
    status: 'active',
  } as unknown as RecordItem;
}

describe('questions', () => {
  const q = item('q1', 'city.beroun.office.question', {
    institution: 'org1',
    title: 'Kdy opraví lávku?',
    text: 'Je zavřená od září.',
  });
  it('are waiting, forwarded or answered', () => {
    expect(buildQuestions([q], [])[0]?.status).toBe('waiting');
    const forwarded = item('a1', 'city.beroun.office.answer', {
      subject: 'q1',
      text: 'x',
      kind: 'forwarded',
    });
    expect(buildQuestions([q], [forwarded])[0]?.status).toBe('forwarded');
    const answer = item(
      'a2',
      'city.beroun.office.answer',
      { subject: 'q1', text: 'V březnu' },
      { at: '2026-12-17T10:00:00.000Z' },
    );
    const view = buildQuestions([q], [forwarded, answer])[0];
    expect(view?.status).toBe('answered');
    expect(view?.answers).toHaveLength(2);
  });
  it('are searched without diacritics and by status', () => {
    const list = buildQuestions([q], []);
    expect(searchQuestions(list, 'lavku', 'all')).toHaveLength(1);
    expect(searchQuestions(list, 'zari', 'all')).toHaveLength(1);
    expect(searchQuestions(list, 'lavku', 'answered')).toHaveLength(0);
    expect(searchQuestions(list, 'jine', 'all')).toHaveLength(0);
  });
});

describe('cases', () => {
  const type = 'city.beroun.office.case';
  it('take the latest state, the latest assignee and the time the closed case disappears', () => {
    const root = item(
      'c1',
      type,
      { institution: 'org1', topic: 'Pergola', status: 'open' },
      { author: 'did:demo:citizen' },
    );
    const assign = item(
      'c2',
      type,
      {
        institution: 'org1',
        topic: 'Pergola',
        status: 'open',
        case: 'c1',
        assignee: 'did:demo:clerk',
      },
      { at: '2026-12-16T11:00:00.000Z' },
    );
    const close = item(
      'c3',
      type,
      { institution: 'org1', topic: 'Pergola', status: 'closed', case: 'c1' },
      { at: '2026-12-16T12:00:00.000Z', expiresAt: '2027-01-15T12:00:00.000Z' },
    );
    const [open] = groupCases([root, assign]);
    expect(open).toMatchObject({
      status: 'open',
      assignee: 'did:demo:clerk',
      author: 'did:demo:citizen',
    });
    const [closed] = groupCases([root, assign, close]);
    expect(closed).toMatchObject({
      status: 'closed',
      assignee: 'did:demo:clerk',
      goneAt: '2027-01-15T12:00:00.000Z',
    });
    expect(groupCases([close])).toHaveLength(0);
  });
});
