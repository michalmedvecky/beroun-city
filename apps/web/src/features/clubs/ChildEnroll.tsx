import { Button, Tag, useToast } from '@beroun/ui';
import { nameOf, useNicknames } from '../../identity/data';
import { useIdentity } from '../../identity/useIdentity';
import { useRecords } from '../../records/useRecords';
import { STATE_LABELS, useMyChildren, type EnrollmentGroup } from './data';
import { ErrorLine, styles, useAction } from './shared';

/**
 * A parent applies a child to the club (no `course`) or to a course or camp.
 * The payment is a button that only pretends (naoko).
 */
export default function ChildEnroll({
  club,
  course,
  price,
  groups,
  onChanged,
}: {
  club: string;
  course?: string;
  /** Text of the price, when there is one. */
  price?: string;
  groups: EnrollmentGroup[];
  onChanged: () => void;
}) {
  const { identity } = useIdentity();
  const { create } = useRecords();
  const toast = useToast();
  const action = useAction();
  const children = useMyChildren();
  const names = useNicknames(children.map((c) => c.identity));

  if (!identity) return null;
  if (children.length === 0) {
    return (
      <p className={styles.meta}>
        Dítě přihlásí rodič s dětským účtem. Přepni se v přepínači rolí třeba na Rodiče.
      </p>
    );
  }

  async function write(child: string, status: 'applied' | 'withdrawn', paid = false) {
    await create(
      'enrollment',
      {
        institution: club,
        applicant: identity as string,
        child,
        ...(course ? { course } : {}),
        status,
        ...(paid ? { paid: true } : {}),
      },
      { visibility: 'private', audience: [club] },
    );
    onChanged();
    toast.show(
      paid
        ? 'Platba je naoko, nic se nestrhlo.'
        : status === 'applied'
          ? 'Přihláška odešla spolku.'
          : 'Dítě je odhlášené.',
    );
  }

  return (
    <div className={styles.stack}>
      <ul className={styles.list} data-testid={course ? 'course-children' : 'club-children'}>
        {children.map((child) => {
          const group = groups.find(
            (g) => g.child === child.identity && g.course === course && g.applicant === identity,
          );
          const active = group && group.state !== 'withdrawn' && group.state !== 'rejected';
          const name = child.nickname ?? nameOf(names, child.identity);
          return (
            <li key={child.identity} className={styles.item}>
              <span className={styles.itemText}>
                <strong>{name}</strong>
                {group ? (
                  <span className={styles.meta} data-testid="enrollment-state">
                    {STATE_LABELS[group.state]}
                    {group.paid ? ' · zaplaceno (naoko)' : ''}
                  </span>
                ) : null}
              </span>
              <span className={styles.row}>
                {!active ? (
                  <Button
                    size="sm"
                    disabled={action.busy}
                    aria-label={`Přihlásit: ${name}`}
                    onClick={() => void action.run(() => write(child.identity, 'applied'))}
                  >
                    Přihlásit
                  </Button>
                ) : (
                  <>
                    {price && !group?.paid ? (
                      <Button
                        size="sm"
                        variant="accent"
                        disabled={action.busy}
                        aria-label={`Zaplatit naoko: ${name}`}
                        onClick={() =>
                          void action.run(() => write(child.identity, 'applied', true))
                        }
                      >
                        Zaplatit (naoko)
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={action.busy}
                      aria-label={`Odhlásit: ${name}`}
                      onClick={() => void action.run(() => write(child.identity, 'withdrawn'))}
                    >
                      Odhlásit
                    </Button>
                  </>
                )}
                {group?.state === 'accepted' ? <Tag tone="success">přijato</Tag> : null}
              </span>
            </li>
          );
        })}
      </ul>
      <ErrorLine error={action.error} />
    </div>
  );
}
