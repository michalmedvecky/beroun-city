import { Button, Card, Tag, useToast } from '@beroun/ui';
import { Link } from 'react-router';
import { useIdentity } from '../../identity/useIdentity';
import { useRecords } from '../../records/useRecords';
import { ErrorLine, styles, useAction } from '../clubs/shared';
import { useBadgesOf, type OwnedBadge } from './data';

/** Collection of my badges. I choose which are public. */
export default function Collection() {
  const { identity, tier } = useIdentity();
  const { create, instance } = useRecords();
  const toast = useToast();
  const action = useAction();
  const { badges, reload, loaded } = useBadgesOf(identity);

  async function setPublic(badge: OwnedBadge, value: boolean) {
    // A record never changes: the same proof goes into a new record and the old one is withdrawn.
    await create(
      'badge',
      { ...badge.body, public: value },
      { visibility: value ? 'public' : 'private', instance: badge.item.record.instance },
    );
    await create('retraction', { subject: badge.item.hash }, { instance });
    reload();
    toast.show(value ? 'Odznak je veřejný na tvém profilu.' : 'Odznak je zase jen tvůj.');
  }

  return (
    <div className={styles.stack}>
      <p className={styles.lead}>
        Odznaky dostaneš za skutečné věci venku: naskenuješ kód na místě, nebo ti odznak potvrdí
        pořadatel. Sbíráš je i jako anonymní identita a po ověření ti zůstanou.
      </p>
      {tier === 'anonymous' ? (
        <p className={styles.meta}>
          Jsi anonymní: odznaky sbírat můžeš. Až se ověříš, zůstanou ti.
        </p>
      ) : null}
      <ErrorLine error={action.error} />
      <Card title={`Moje odznaky (${badges.length})`}>
        {!loaded ? <p className={styles.meta}>Načítám…</p> : null}
        {loaded && badges.length === 0 ? (
          <p className={styles.lead} data-testid="no-badges">
            Zatím žádný. <Link to="/app/odznaky/skenovat">Naskenuj kód na místě</Link> nebo si vyber{' '}
            <Link to="/app/odznaky/vyzvy">výzvu</Link>.
          </p>
        ) : null}
        <ul className={styles.list} data-testid="badge-list">
          {badges.map((badge) => (
            <li key={badge.item.hash} className={styles.item}>
              <span className={styles.itemText}>
                <strong>🏅 {badge.title}</strong>
                <span className={styles.meta}>
                  {new Date(badge.item.record.createdAt).toLocaleDateString('cs-CZ')}
                </span>
              </span>
              <span className={styles.row}>
                <Tag tone={badge.body.public ? 'success' : 'neutral'}>
                  {badge.body.public ? 'veřejný' : 'jen můj'}
                </Tag>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={action.busy}
                  onClick={() => void action.run(() => setPublic(badge, !badge.body.public))}
                  aria-label={`${badge.body.public ? 'Skrýt' : 'Ukázat na profilu'}: ${badge.title}`}
                >
                  {badge.body.public ? 'Skrýt' : 'Ukázat'}
                </Button>
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
