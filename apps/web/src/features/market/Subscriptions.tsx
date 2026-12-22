import { Button, Card, Field } from '@beroun/ui';
import { useState } from 'react';
import { OFFER_KINDS, type OfferKind } from './domain';
import styles from './market.module.css';
import {
  addSubscription,
  describeSubscription,
  removeSubscription,
  useSubscriptions,
} from './subscriptions';
import { Back } from './ui';
import { AppHead } from '../../visual/AppHead';

const RADII = [
  { value: 500, label: 'do 500 m' },
  { value: 1000, label: 'do 1 km' },
  { value: 3000, label: 'do 3 km' },
  { value: 10000, label: 'do 10 km' },
];

export default function Subscriptions() {
  const subscriptions = useSubscriptions();
  const [kinds, setKinds] = useState<OfferKind[]>([]);
  const [words, setWords] = useState('');
  const [radius, setRadius] = useState(3000);

  return (
    <div className={styles.stack}>
      <Back />
      <AppHead
        motif="houses"
        lead={
          <>
            „Dej vědět, když někdo poblíž nabídne přívěs.“ Hlídá to tvůj telefon, žádný server neví,
            co sháníš.
          </>
        }
      >
        Odběry
      </AppHead>

      <Card title="Nový odběr">
        <div className={styles.stack}>
          <div className={styles.chips} role="group" aria-label="Druh nabídky">
            {OFFER_KINDS.map((k) => (
              <button
                key={k.kind}
                type="button"
                className={styles.chip}
                aria-pressed={kinds.includes(k.kind)}
                onClick={() =>
                  setKinds((c) =>
                    c.includes(k.kind) ? c.filter((x) => x !== k.kind) : [...c, k.kind],
                  )
                }
              >
                {k.icon} {k.label}
              </button>
            ))}
          </div>
          <Field
            label="Slova v nabídce (nepovinné)"
            value={words}
            onChange={(e) => setWords(e.target.value)}
            placeholder="přívěs"
            data-testid="sub-words"
          />
          <label className={styles.label}>
            Jak daleko
            <select
              className={styles.select}
              value={radius}
              onChange={(e) => setRadius(Number(e.target.value))}
            >
              {RADII.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
          <Button
            variant="accent"
            data-testid="sub-add"
            onClick={() => {
              addSubscription({ kinds, words, radiusMeters: radius });
              setWords('');
              setKinds([]);
            }}
          >
            Hlídat
          </Button>
        </div>
      </Card>

      <Card title="Moje odběry">
        {subscriptions.length ? (
          <ul className={styles.list} data-testid="sub-list">
            {subscriptions.map((s) => (
              <li key={s.id} className={styles.item}>
                <span>{describeSubscription(s)}</span>
                <Button size="sm" variant="ghost" onClick={() => removeSubscription(s.id)}>
                  Zrušit
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.meta}>Zatím nic nehlídáš.</p>
        )}
        <p className={styles.meta}>
          Odběr se vyhodnocuje, když máš Sousedy otevřené, a jen podle polohy, kterou telefon zná.
          Když aplikaci zavřeš, nic nehlídá.
        </p>
      </Card>
    </div>
  );
}
