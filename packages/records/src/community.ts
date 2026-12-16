/**
 * Rules of the community records (package 10) that the client and the server
 * must read the same way: rewards of Berounské hodiny, the state of an
 * enrollment and the credit of hours.
 */

/** Rewards that the town gives for hours. Made up for the demo (naoko). */
export const HOURS_REWARDS = [
  { id: 'bazen', title: 'Vstup na městský bazén', hours: 5 },
  { id: 'muzeum', title: 'Vstup do muzea', hours: 3 },
  { id: 'knihovna', title: 'Roční průkazka do knihovny', hours: 4 },
] as const;

export function rewardById(id: string) {
  return HOURS_REWARDS.find((reward) => reward.id === id);
}

export interface EnrollmentEntry {
  /** Who wrote it: the club (`byClub`) or the applicant. */
  byClub: boolean;
  status: 'applied' | 'withdrawn' | 'accepted' | 'rejected';
  paid?: boolean;
  /** Order: bigger is newer. */
  order: number;
}

export type EnrollmentState = 'applied' | 'accepted' | 'rejected' | 'withdrawn';

/**
 * State of one enrollment from its records. The club decides accepted or
 * rejected (its latest word counts); the applicant can apply or withdraw (their
 * latest word counts). A new application after a rejection starts again: the
 * club's decision only counts when it is newer than the latest application.
 */
export function resolveEnrollment(entries: readonly EnrollmentEntry[]): {
  state: EnrollmentState;
  paid: boolean;
} {
  const sorted = [...entries].sort((a, b) => a.order - b.order);
  const lastApplicant = [...sorted].reverse().find((e) => !e.byClub);
  const lastClub = [...sorted].reverse().find((e) => e.byClub);
  const paid = sorted.some((e) => !e.byClub && e.paid === true);
  if (lastApplicant?.status === 'withdrawn') return { state: 'withdrawn', paid };
  if (lastClub && (!lastApplicant || lastClub.order > lastApplicant.order)) {
    return {
      state: lastClub.status === 'accepted' ? 'accepted' : 'rejected',
      paid,
    };
  }
  // The applicant wrote after the club: an accepted child who only paid stays accepted.
  const acceptedBefore = lastClub?.status === 'accepted';
  if (acceptedBefore && lastApplicant?.status === 'applied' && lastApplicant.paid) {
    return { state: 'accepted', paid };
  }
  return { state: 'applied', paid };
}

/** Credit in hours: confirmed minus spent. */
export function creditBalance(confirmedHours: readonly number[], spentHours: readonly number[]) {
  const earned = confirmedHours.reduce((sum, h) => sum + h, 0);
  const spent = spentHours.reduce((sum, h) => sum + h, 0);
  return { earned, spent, balance: earned - spent };
}

/** Kind of code that a place or an organizer shows for a badge. */
export const BADGE_CODE_KIND = 'badge';
/** Seconds that a badge code on a screen or a sign is valid. The screen makes a new one before that. */
export const BADGE_CODE_SECONDS = 30;
/** Tolerance of clocks when a badge code is checked, in milliseconds. */
export const BADGE_CODE_SKEW_MS = 5_000;

export interface BadgeCodeData {
  /** Institution that issues the badge. */
  issuer: string;
  badge: string;
  /** Name of the badge for the screen (signed with the rest). */
  title?: string;
  challenge?: string;
  /** Code made for one person only (confirmation by the organizer). */
  to?: string;
}
