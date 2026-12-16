import { Button, Card, Tag, useToast } from '@beroun/ui';
import { useCallback, useEffect, useState } from 'react';
import { useDemoState } from '../../demo/DemoState';
import {
  control,
  formatDate,
  presentationCall,
  shortHash,
  type FederationView,
  type TrustView,
} from './api';
import { usePresentationState } from './pulse';
import { EVENT_ICONS } from './useDisplayEvents';
import styles from './presentation.module.css';

const AGENT_NAMES: Record<string, string> = {
  moderator: 'AI moderátor',
  connector: 'konektor (převzatý obsah)',
  assistant: 'Medvěd',
  issuer: 'vydavatel hlasovacích lístků',
};

/** Reads a view now and every `everyMs`. */
function usePolled<T>(path: string, everyMs: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let active = true;
    const load = () =>
      presentationCall<T>(path)
        .then((value) => {
          if (!active) return;
          setData(value);
          setError(null);
        })
        .catch((e: unknown) => active && setError(e instanceof Error ? e.message : String(e)));
    void load();
    const timer = setInterval(() => void load(), everyMs);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [path, everyMs, version]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, error, reload };
}

/** "Kdo to drží": the city key, the operator's delegation, witnesses and copies. */
export function TrustPanel({ big = false }: { big?: boolean }) {
  const { instance } = useDemoState();
  const state = usePresentationState();
  const toast = useToast();
  const { data, error, reload } = usePolled<TrustView>(`/trust?instance=${instance}`, 3000);
  const [busy, setBusy] = useState(false);

  async function act(action: 'revoke' | 'renew') {
    setBusy(true);
    try {
      await control('operator', { instance, action });
      toast.show(
        action === 'revoke'
          ? 'Pověření je odebrané. Zápisy stojí, čtení běží.'
          : 'Nové pověření je podepsané. Zápisy jedou.',
      );
      reload();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : String(e), { tone: 'error' });
    } finally {
      setBusy(false);
    }
  }

  if (!data) return <p className={styles.muted}>{error ?? 'Načítám…'}</p>;
  const op = data.operator;
  return (
    <div className={big ? styles.bigStack : styles.stack} data-testid="trust-panel">
      <Card title={`Klíč města ${data.instanceName}`}>
        <p className={styles.mono} title={data.cityKey}>
          {shortHash(data.cityKey, 28)}
        </p>
        <p>
          Podepisuje potvrzení, instituce, pověření a seznamy. Drží ho{' '}
          <strong>
            {data.holdersNeeded} z {data.holders.length}
          </strong>{' '}
          držitelů. <Tag tone="warn">naoko</Tag>
        </p>
        <ul className={styles.list}>
          {data.holders.map((holder) => (
            <li key={holder.label}>
              {holder.label} · {holder.token}
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Pověření provozovatele">
        <p data-testid="operator-status" data-active={op.active}>
          {op.active ? (
            <>
              <Tag tone="success">platí</Tag> do{' '}
              <strong>{formatDate(op.delegation?.validUntil ?? '')}</strong>
            </>
          ) : (
            <>
              <Tag tone="warn">odebrané</Tag> Zápisy do instance stojí, čtení běží dál.
            </>
          )}
        </p>
        {op.delegation ? (
          <p className={styles.muted}>
            Záznam {shortHash(op.delegation.hash)} podepsal klíč města, podpis{' '}
            <span className={styles.mono}>{shortHash(op.delegation.signature, 16)}</span>.
          </p>
        ) : null}
        {!op.active && op.revoked ? (
          <p className={styles.muted}>
            Odvoláno {formatDate(op.revoked.revokedAt)} podepsaným záznamem{' '}
            {shortHash(op.revoked.revocation ?? '')}.
          </p>
        ) : null}
        {state?.presenter ? (
          <div className={styles.row}>
            {op.active ? (
              <Button variant="accent" onClick={() => void act('revoke')} disabled={busy}>
                Odebrat pověření provozovateli
              </Button>
            ) : (
              <Button onClick={() => void act('renew')} disabled={busy}>
                Vydat nové pověření
              </Button>
            )}
          </div>
        ) : (
          <p className={styles.muted}>Odebrat pověření předvádí přednášející.</p>
        )}
        {data.agents.length ? (
          <>
            <p>Pod pověřením běží:</p>
            <ul className={styles.list}>
              {data.agents.map((agent) => (
                <li key={agent.role}>
                  {AGENT_NAMES[agent.role] ?? agent.role}, do {formatDate(agent.validUntil)}
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </Card>

      <Card title="Svědci a kopie">
        {data.witnesses.length ? (
          <ul className={styles.list}>
            {data.witnesses.map((w) => (
              <li key={w.hash}>
                {w.name} je svědkem od {formatDate(w.since)}
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.muted}>Zatím žádný svědek.</p>
        )}
        <p>
          Svědek by spolupodepisoval každý seznam. <Tag tone="warn">naoko</Tag> V demu je jen
          zapsané uznání, nic se nespolupodepisuje.
        </p>
        <ul className={styles.list}>
          {data.copies.map((copy) => (
            <li key={copy.label}>
              {copy.label}: {copy.where}
            </li>
          ))}
        </ul>
        {data.lastCheckpoint ? (
          <p className={styles.muted}>
            Poslední podepsaný seznam č. {data.lastCheckpoint.seq} ({data.lastCheckpoint.count}{' '}
            záznamů), {formatDate(data.lastCheckpoint.issuedAt)}.
          </p>
        ) : null}
      </Card>
    </div>
  );
}

/** Beroun and Králův Dvůr side by side: recognition, witnesses, the flow of events. */
export function FederationPanel({ big = false }: { big?: boolean }) {
  const { data, error } = usePolled<FederationView>('/federation', big ? 2000 : 4000);
  if (!data) return <p className={styles.muted}>{error ?? 'Načítám…'}</p>;
  return (
    <div className={big ? styles.bigStack : styles.stack} data-testid="federation-panel">
      <div className={styles.twoCities}>
        {data.instances.map((city) => (
          <Card key={city.id} title={city.name}>
            <p className={styles.mono} title={city.key}>
              {shortHash(city.key, 22)}
            </p>
            <p>
              {city.records} záznamů, za poslední hodinu {city.lastHour}. Návštěvníků z jiného
              města: <strong>{city.visitors}</strong>.
            </p>
            {city.recognizes.map((r) => (
              <p key={r.hash}>
                Uznává <strong>{r.name}</strong>
                {r.scopes.includes('witness') ? ' a je mu svědkem' : ''} (záznam {shortHash(r.hash)}
                ).
              </p>
            ))}
            <ul className={styles.events} aria-label={`Dění v instanci ${city.name}`}>
              {city.events
                .slice()
                .reverse()
                .map((event) => (
                  <li key={event.seq}>
                    <span aria-hidden="true">{EVENT_ICONS[event.kind]}</span> {event.text}
                  </li>
                ))}
            </ul>
          </Card>
        ))}
      </div>
      <div className={styles.twoCities}>
        <Card title="Co si města vyměnila">
          <ul className={styles.list}>
            {data.exchanged.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </Card>
        <Card title="Co si nevyměnila">
          <ul className={styles.list}>
            {data.notExchanged.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
