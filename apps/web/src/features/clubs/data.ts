import {
  RecordTypes,
  resolveEnrollment,
  type BodyOf,
  type EnrollmentEntry,
  type EnrollmentState,
  type RecordItem,
} from '@beroun/records';
import { useEffect, useMemo, useState } from 'react';
import { identityCall, type ChildView } from '../../identity/api';
import { identityStore } from '../../identity/store';
import { useIdentity } from '../../identity/useIdentity';
import { bodyOf, useRecordList } from './shared';

export type EnrollmentBody = BodyOf<'enrollment'>;
export type EventBody = BodyOf<'event'>;

export interface EnrollmentGroup {
  key: string;
  applicant: string;
  child?: string;
  course?: string;
  state: EnrollmentState;
  paid: boolean;
}

/** Enrollments of a club that I may see (the club's members see all, a parent only their own). */
export function useEnrollments(club: string) {
  const list = useRecordList(
    { type: RecordTypes.enrollment.type, subject: club, limit: 200 },
    { watch: [RecordTypes.enrollment.type] },
  );
  const groups = useMemo(() => {
    const map = new Map<
      string,
      { base: Omit<EnrollmentGroup, 'state' | 'paid'>; entries: EnrollmentEntry[] }
    >();
    // Oldest first so that the order number follows time.
    [...list.items].reverse().forEach((item: RecordItem, index) => {
      const body = bodyOf<EnrollmentBody>(item);
      const key = `${body.applicant}|${body.child ?? ''}|${body.course ?? ''}`;
      const group = map.get(key) ?? {
        base: {
          key,
          applicant: body.applicant,
          ...(body.child ? { child: body.child } : {}),
          ...(body.course ? { course: body.course } : {}),
        },
        entries: [],
      };
      group.entries.push({
        byClub: item.record.actingFor === club,
        status: body.status,
        ...(body.paid ? { paid: true } : {}),
        order: index,
      });
      map.set(key, group);
    });
    return [...map.values()].map((g): EnrollmentGroup => ({
      ...g.base,
      ...resolveEnrollment(g.entries),
    }));
  }, [list.items, club]);
  return { groups, reload: list.reload, loaded: list.loaded };
}

/** My children (only a parent has any). */
export function useMyChildren(): ChildView[] {
  const { identity, tier } = useIdentity();
  const [children, setChildren] = useState<ChildView[]>([]);
  useEffect(() => {
    if (!identity || tier === 'anonymous') return;
    let active = true;
    void identityStore
      .current()
      .then((who) => identityCall<{ children: ChildView[] }>(who, 'GET', '/children'))
      .then((res) => active && setChildren(res.children))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [identity, tier]);
  return children;
}

export const STATE_LABELS: Record<EnrollmentState, string> = {
  applied: 'čeká na spolek',
  accepted: 'přijato',
  rejected: 'zamítnuto',
  withdrawn: 'odhlášeno',
};
