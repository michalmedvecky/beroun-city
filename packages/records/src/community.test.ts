import { describe, expect, it } from 'vitest';
import { creditBalance, resolveEnrollment, rewardById } from './community.js';

describe('enrollment state', () => {
  const applied = { byClub: false, status: 'applied', order: 1 } as const;
  it('starts as applied and follows the club decision', () => {
    expect(resolveEnrollment([applied]).state).toBe('applied');
    expect(resolveEnrollment([applied, { byClub: true, status: 'accepted', order: 2 }]).state).toBe(
      'accepted',
    );
    expect(resolveEnrollment([applied, { byClub: true, status: 'rejected', order: 2 }]).state).toBe(
      'rejected',
    );
  });
  it('lets the applicant withdraw and apply again after a rejection', () => {
    const rejected = [applied, { byClub: true, status: 'rejected', order: 2 } as const];
    expect(resolveEnrollment([...rejected, { ...applied, order: 3 }]).state).toBe('applied');
    expect(
      resolveEnrollment([...rejected, { byClub: false, status: 'withdrawn', order: 3 }]).state,
    ).toBe('withdrawn');
  });
  it('keeps an accepted child accepted when the parent pays (naoko)', () => {
    const state = resolveEnrollment([
      applied,
      { byClub: true, status: 'accepted', order: 2 },
      { byClub: false, status: 'applied', paid: true, order: 3 },
    ]);
    expect(state).toEqual({ state: 'accepted', paid: true });
  });
});

describe('credit of hours', () => {
  it('is confirmed minus spent', () => {
    expect(creditBalance([3, 2], [3])).toEqual({ earned: 5, spent: 3, balance: 2 });
    expect(rewardById('muzeum')?.hours).toBe(3);
    expect(rewardById('nic')).toBeUndefined();
  });
});
