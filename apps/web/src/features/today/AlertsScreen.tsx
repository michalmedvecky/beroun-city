import { RecordTypes, institutionIdForHash, type BodyOf } from '@beroun/records';
import { Button, Card, Field, Switch, useToast, useXRayScreen } from '@beroun/ui';
import { useEffect, useState } from 'react';
import { useDemoState } from '../../demo/DemoState';
import { useIdentity } from '../../identity/useIdentity';
import { recordsClient } from '../../records/client';
import { useRecords } from '../../records/useRecords';
import { AlertCard, LEVEL_LABELS, useActiveAlerts, type AlertLevel } from './alerts';
import { useConfig } from './data';
import { currentSubscription, disablePush, enablePush, pushSupport, type PushTopic } from './push';
import styles from './Today.module.css';
import { alertsXRay } from './xray';

const DURATIONS: readonly { hours: number; label: string }[] = [
  { hours: 1, label: '1 hodina' },
  { hours: 6, label: '6 hodin' },
  { hours: 24, label: '1 den' },
  { hours: 72, label: '3 dny' },
];

/** The institution of the city (office or department) the person is a member of, or null. */
function useCityInstitution(): string | null {
  const { info } = useIdentity();
  const { instance } = useDemoState();
  const [found, setFound] = useState<{ key: string; id: string | null } | null>(null);
  const memberships = info?.memberships ?? [];
  const key = memberships.map((m) => m.institution).join(',');

  useEffect(() => {
    if (!key) return;
    let active = true;
    recordsClient
      .query({ type: RecordTypes.institution.type, instance, limit: 200 })
      .then((page) => {
        if (!active) return;
        const mine = new Set(
          memberships
            .filter((m) => m.role === 'admin' || m.role === 'member')
            .map((m) => m.institution),
        );
        const city = page.items.find((item) => {
          const body = item.record.body as BodyOf<'institution'>;
          return (
            (body.kind === 'office' || body.kind === 'department') &&
            mine.has(institutionIdForHash(item.hash))
          );
        });
        setFound({ key: `${key}|${instance}`, id: city ? institutionIdForHash(city.hash) : null });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, instance]);
  return key && found?.key === `${key}|${instance}` ? found.id : null;
}

/** `/app/upozorneni`: the alerts valid now, phone notifications, and issuing for the city. */
export default function AlertsScreen() {
  useXRayScreen(alertsXRay);
  const alerts = useActiveAlerts();
  const city = useCityInstitution();
  return (
    <div className={styles.stack}>
      <h1 className={styles.title}>Upozornění</h1>
      {alerts.length === 0 ? (
        <Card>
          <p className={styles.muted} data-testid="no-alerts">
            Teď žádné upozornění neplatí.
          </p>
        </Card>
      ) : (
        <div className={styles.stack} data-testid="alert-list">
          {alerts.map((alert) => (
            <AlertCard key={alert.hash} alert={alert} />
          ))}
        </div>
      )}
      <PushSettings />
      {city ? <IssueAlert institution={city} /> : null}
    </div>
  );
}

function PushSettings() {
  const config = useConfig();
  const toast = useToast();
  const support = pushSupport();
  const [alertsOn, setAlertsOn] = useState(true);
  const [morningOn, setMorningOn] = useState(true);
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void currentSubscription().then((s) => setSubscribed(s !== null));
  }, []);

  const topics = (): PushTopic[] => [
    ...(alertsOn ? (['alerts'] as const) : []),
    ...(morningOn ? (['morning'] as const) : []),
  ];

  async function toggle() {
    if (!config?.push.publicKey) return;
    setBusy(true);
    try {
      if (subscribed) {
        await disablePush();
        setSubscribed(false);
        toast.show('Upozornění v telefonu jsou vypnutá.');
      } else {
        await enablePush(config.push.publicKey, topics());
        setSubscribed(true);
        toast.show('Upozornění v telefonu jsou zapnutá.');
      }
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'Nepovedlo se.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Upozornění v telefonu">
      {!config ? (
        <p className={styles.muted}>Načítám…</p>
      ) : !config.push.enabled ? (
        <p className={styles.muted} data-testid="push-off">
          Tenhle server nemá zapnuté upozornění v telefonu (chybí klíče). Upozornění uvidíš jen v
          aplikaci, nahoře nad vším.
        </p>
      ) : !support.supported ? (
        <p className={styles.muted} data-testid="push-unsupported">
          {support.reason}
        </p>
      ) : (
        <div className={styles.stack}>
          <Switch
            label="Krizová upozornění"
            checked={alertsOn}
            onChange={setAlertsOn}
            disabled={subscribed}
          />
          <Switch
            label="Ranní přehled"
            checked={morningOn}
            onChange={setMorningOn}
            disabled={subscribed}
          />
          <Button
            variant={subscribed ? 'outline' : 'accent'}
            block
            disabled={busy || (!subscribed && topics().length === 0)}
            onClick={() => void toggle()}
          >
            {subscribed ? 'Vypnout upozornění v telefonu' : 'Zapnout upozornění v telefonu'}
          </Button>
          <p className={styles.source}>
            Ranní přehled přijde jednou denně, ráno. Upozornění nepoznají tvoji ulici, ta zůstává
            jen v aplikaci.
          </p>
        </div>
      )}
    </Card>
  );
}

function IssueAlert({ institution }: { institution: string }) {
  const { create } = useRecords();
  const toast = useToast();
  const [level, setLevel] = useState<AlertLevel>('info');
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [area, setArea] = useState('');
  const [hours, setHours] = useState(24);
  const [busy, setBusy] = useState(false);

  async function issue() {
    setBusy(true);
    try {
      await create(
        'alert',
        {
          level,
          title: title.trim(),
          text: text.trim(),
          ...(area.trim() ? { area: area.trim() } : {}),
        },
        {
          actingFor: institution,
          expiresAt: new Date(Date.now() + hours * 3600_000).toISOString(),
        },
      );
      setTitle('');
      setText('');
      setArea('');
      toast.show('Upozornění je vydané a vidí ho všichni.');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'Upozornění se nepovedlo vydat.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Vydat upozornění" data-testid="issue-alert">
      <div className={styles.stack}>
        <div className={styles.row} role="group" aria-label="Úroveň">
          {(Object.keys(LEVEL_LABELS) as AlertLevel[]).map((id) => (
            <Button
              key={id}
              size="sm"
              variant={level === id ? 'primary' : 'outline'}
              aria-pressed={level === id}
              onClick={() => setLevel(id)}
            >
              {LEVEL_LABELS[id]}
            </Button>
          ))}
        </div>
        <Field
          label="Nadpis"
          value={title}
          maxLength={120}
          onChange={(e) => setTitle(e.target.value)}
        />
        <div>
          <label className={styles.label} htmlFor="alert-text">
            Text
          </label>
          <textarea
            id="alert-text"
            className={styles.textarea}
            rows={3}
            maxLength={2000}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>
        <Field
          label="Kde (nepovinné)"
          value={area}
          maxLength={200}
          onChange={(e) => setArea(e.target.value)}
        />
        <div className={styles.row} role="group" aria-label="Jak dlouho platí">
          {DURATIONS.map((d) => (
            <Button
              key={d.hours}
              size="sm"
              variant={hours === d.hours ? 'primary' : 'outline'}
              aria-pressed={hours === d.hours}
              onClick={() => setHours(d.hours)}
            >
              {d.label}
            </Button>
          ))}
        </div>
        <Button
          variant="accent"
          block
          disabled={busy || !title.trim() || !text.trim()}
          onClick={() => void issue()}
        >
          Vydat upozornění
        </Button>
        <p className={styles.source}>
          Upozornění je veřejné a objeví se všem nahoře v aplikaci. Vydat ho smí jen úřad nebo
          odbor.
        </p>
      </div>
    </Card>
  );
}
