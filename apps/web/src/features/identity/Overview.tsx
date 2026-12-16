import { Button, Card } from '@beroun/ui';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { INSTANCES, instanceById, isInstanceId } from '../../demo/instances';
import { identityCall, type RecoveryView } from '../../identity/api';
import { identityStore } from '../../identity/store';
import { useIdentity } from '../../identity/useIdentity';
import { roleById } from '../../demo/roles';
import { TierTag, useAction, ErrorLine } from './components';
import styles from './identity.module.css';

const MENU = [
  { to: 'profil', icon: '✏️', title: 'Profil', note: 'Přezdívka a jméno' },
  { to: 'overeni', icon: '✅', title: 'Ověřit se', note: 'Banka, úřad nebo rodič' },
  { to: 'kamosi', icon: '🤝', title: 'Kámoši', note: 'QR kód a skenování' },
  { to: 'zarizeni', icon: '📱', title: 'Zařízení a klíče', note: 'Druhé zařízení, zamknutí' },
  { to: 'obnova', icon: '🆘', title: 'Ztratil jsem mobil', note: 'Obnova identity' },
  { to: 'deti', icon: '🧒', title: 'Dítě a rodič', note: 'Co smí dítě' },
  { to: 'instituce', icon: '🏛️', title: 'Instituce', note: 'Odbory, spolky, podniky' },
  { to: 'potvrdit', icon: '🪪', title: 'Potvrdit někoho', note: 'Pracoviště úředníka a rodiče' },
];

export default function Overview() {
  const identity = useIdentity();
  const role = roleById(identity.roleId);
  const credential = identity.credentials[identity.instance];
  const tierInfo = identity.info?.tiers[identity.instance];
  const [pending, setPending] = useState<RecoveryView[]>([]);
  const action = useAction();

  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (identity.status !== 'ready') return;
    let active = true;
    const poll = () =>
      identityStore
        .current()
        .then((who) => identityCall<{ requests: RecoveryView[] }>(who, 'GET', '/recovery/pending'))
        .then((res) => active && setPending(res.requests))
        .catch(() => undefined);
    void poll();
    const timer = setInterval(() => void poll(), 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [identity.status, tick]);

  const instanceName = isInstanceId(identity.instance)
    ? instanceById(identity.instance).name
    : identity.instance;

  return (
    <div className={styles.stack}>
      <h1 className={styles.title}>Já a ověření</h1>

      {identity.expiredNotice ? (
        <p className={styles.notice} role="status">
          Tvoje anonymní identita zanikla, protože ses dlouho neozval. Vytvořili jsme ti novou.{' '}
          <Button size="sm" variant="outline" onClick={() => identityStore.clearExpiredNotice()}>
            Rozumím
          </Button>
        </p>
      ) : null}

      {identity.status === 'locked' ? (
        <p className={styles.notice} role="alert" data-testid="locked-notice">
          Klíč v tomhle zařízení je zamčený, nové záznamy s ním server odmítne. Obnov identitu na
          téhle stránce v části „Ztratil jsem mobil“, nebo začni znovu jako nový anonym.{' '}
          <Button
            size="sm"
            variant="outline"
            onClick={() => void action.run(() => identityStore.restartOwn())}
          >
            Začít znovu
          </Button>
        </p>
      ) : null}

      {pending.length > 0 ? (
        <p className={styles.notice} role="alert" data-testid="pending-recovery">
          Někdo chce obnovit tvoji identitu na novém zařízení (
          {pending[0]?.status === 'waiting_period' ? 'čeká se na lhůtu' : 'čeká na potvrzení'}).
          Nejsi to ty?{' '}
          <Button
            size="sm"
            variant="accent"
            onClick={() =>
              void action.run(async () => {
                await identityCall(await identityStore.current(), 'POST', '/recovery/stop');
                setTick((n) => n + 1);
              })
            }
          >
            Zastavit obnovu
          </Button>
        </p>
      ) : null}
      <ErrorLine error={action.error} />

      <Card title={identity.nickname ?? role.label}>
        <div className={styles.row}>
          <span data-testid="my-tier">
            <TierTag tier={identity.tier} />
          </span>
          <span className={styles.meta}>
            {role.id === 'own' ? 'Tvoje vlastní identita' : `Postava: ${role.label}`}
          </span>
        </div>
        {tierInfo?.via === 'recognition' ? (
          <p className={styles.meta} data-testid="recognition-note">
            V instanci {instanceName} jsi návštěvník, protože tě ověřilo jiné uznané město. Cizí
            občan je tu nejvýš návštěvník.
          </p>
        ) : null}
        {INSTANCES.length > 1 ? (
          <ul className={styles.list} aria-label="Stupně v instancích">
            {INSTANCES.map((instance) => (
              <li key={instance.id} className={styles.item}>
                <span>{instance.name}</span>
                <TierTag tier={(identity.info?.tiers[instance.id]?.tier as never) ?? 'anonymous'} />
              </li>
            ))}
          </ul>
        ) : null}
        {credential?.guardian ? (
          <p className={styles.meta}>
            Máš dětský účet. Rodič nastavuje, co uvidíš a koho přidáš (Dítě a rodič).
          </p>
        ) : null}
        <p className={styles.meta}>
          Číslo identity: <span className={styles.mono}>{identity.identity ?? '…'}</span>
        </p>
        {identity.status === 'error' ? <ErrorLine error={identity.error} /> : null}
      </Card>

      <ul className={styles.menu}>
        {MENU.map((item) => (
          <li key={item.to}>
            <Link to={item.to} className={styles.menuLink}>
              <span className={styles.menuIcon} aria-hidden="true">
                {item.icon}
              </span>
              <span className={styles.menuText}>
                <strong>{item.title}</strong>
                <span className={styles.meta}>{item.note}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
