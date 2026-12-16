import { RecordTypes, type BodyOf } from '@beroun/records';
import { Button, Card, useToast } from '@beroun/ui';
import { nameOf, useNicknames } from '../../identity/data';
import { useRecords } from '../../records/useRecords';
import type { InstitutionDetail } from '../../identity/api';
import type { EnrollmentGroup } from './data';
import { ErrorLine, bodyOf, styles, useAction, useRecordList } from './shared';

/** The club's side: applications of children and requests to join. */
export default function Requests({
  club,
  detail,
  groups,
  isAdmin,
  onChanged,
}: {
  club: string;
  detail: InstitutionDetail;
  groups: EnrollmentGroup[];
  isAdmin: boolean;
  onChanged: () => void;
}) {
  const { create } = useRecords();
  const toast = useToast();
  const action = useAction();
  const waiting = groups.filter((g) => g.state === 'applied');
  const names = useNicknames(waiting.flatMap((g) => [g.applicant, ...(g.child ? [g.child] : [])]));
  const events = useRecordList({ type: RecordTypes.event.type, actingFor: club, limit: 100 });
  const courseTitle = (hash?: string) =>
    hash
      ? bodyOf<BodyOf<'event'>>(
          events.items.find((i) => i.hash === hash) ??
            ({ record: { body: { title: 'kroužek' } } } as never),
        ).title
      : 'oddíl';

  async function decide(group: EnrollmentGroup, status: 'accepted' | 'rejected') {
    if (!group.child && status === 'accepted') {
      if (!isAdmin) throw new Error('Do spolku přijímá jen správce.');
      await create(
        'membership',
        { institution: club, member: group.applicant, role: 'member', title: 'člen' },
        { actingFor: club, instance: detail.instance },
      );
    }
    await create(
      'enrollment',
      {
        institution: club,
        applicant: group.applicant,
        ...(group.child ? { child: group.child } : {}),
        ...(group.course ? { course: group.course } : {}),
        status,
      },
      {
        actingFor: club,
        visibility: 'private',
        audience: [group.applicant],
        instance: detail.instance,
      },
    );
    onChanged();
    toast.show(status === 'accepted' ? 'Přijato.' : 'Zamítnuto.');
  }

  return (
    <Card title="Přihlášky a žádosti">
      <p className={styles.meta}>Tohle vidí jen spolek a ten, kdo žádá (rodič).</p>
      {waiting.length === 0 ? <p className={styles.meta}>Nic nečeká.</p> : null}
      <ul className={styles.list} data-testid="request-list">
        {waiting.map((group) => {
          const who = nameOf(names, group.child ?? group.applicant);
          return (
            <li key={group.key} className={styles.item}>
              <span className={styles.itemText}>
                <strong>{who}</strong>
                <span className={styles.meta}>
                  {group.child ? `dítě, rodič ${nameOf(names, group.applicant)}` : 'chce se přidat'}{' '}
                  · {courseTitle(group.course)}
                  {group.paid ? ' · zaplaceno (naoko)' : ''}
                </span>
              </span>
              <span className={styles.row}>
                <Button
                  size="sm"
                  disabled={action.busy}
                  aria-label={`Přijmout: ${who}`}
                  onClick={() => void action.run(() => decide(group, 'accepted'))}
                >
                  Přijmout
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={action.busy}
                  aria-label={`Zamítnout: ${who}`}
                  onClick={() => void action.run(() => decide(group, 'rejected'))}
                >
                  Zamítnout
                </Button>
              </span>
            </li>
          );
        })}
      </ul>
      <ErrorLine error={action.error} />
    </Card>
  );
}
