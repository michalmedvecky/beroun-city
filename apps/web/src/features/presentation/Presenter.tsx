/**
 * The presenter's controls (`/displej/ovladani`, behind the presenter code)
 * and the check before the presentation (`/displej/kontrola`).
 */
import { Button, Card, Field, Tag, useToast } from '@beroun/ui';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import {
  SCENE_LABELS,
  control,
  formatDate,
  presentationCall,
  type PreflightCheck,
  type Scene,
} from './api';
import { pulseNow, usePresentationState } from './pulse';
import styles from './presentation.module.css';

const STATUS_LABELS: Record<PreflightCheck['status'], string> = {
  ok: 'v pořádku',
  warn: 'pozor',
  fail: 'chyba',
};

export function PreflightList() {
  const [checks, setChecks] = useState<PreflightCheck[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    presentationCall<{ checks: PreflightCheck[] }>('/preflight')
      .then((res) => {
        setChecks(res.checks);
        setError(null);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);
  useEffect(() => {
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [load]);
  if (!checks) return <p className={styles.muted}>{error ?? 'Načítám…'}</p>;
  return (
    <ul className={styles.checks} data-testid="preflight">
      {checks.map((check) => (
        <li key={check.id} data-status={check.status}>
          <Tag tone={check.status === 'ok' ? 'success' : 'warn'}>{STATUS_LABELS[check.status]}</Tag>{' '}
          <strong>{check.label}</strong>
          <span className={styles.checkDetail}>{check.detail}</span>
        </li>
      ))}
    </ul>
  );
}

export function PreflightScreen() {
  return (
    <main className={styles.page}>
      <h1>Kontrola před prezentací</h1>
      <p className={styles.muted}>Obnovuje se každých pět vteřin.</p>
      <PreflightList />
      <p>
        <Link to="/displej/ovladani">Ovládání prezentace</Link> · <Link to="/displej">Displej</Link>
      </p>
    </main>
  );
}

function PresenterLogin({ onDone }: { onDone: () => void }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      await presentationCall('/presenter', { method: 'POST', body: { code } });
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }
  return (
    <Card title="Jen pro přednášejícího">
      <form onSubmit={(e) => void submit(e)} className={styles.stack}>
        <Field
          label="Kód přednášejícího"
          type="password"
          autoComplete="current-password"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          error={error ?? undefined}
        />
        <Button type="submit">Odemknout ovládání</Button>
      </form>
    </Card>
  );
}

const ALERT_PRESET = {
  level: 'danger',
  title: 'Zkouška: velká voda na Berounce',
  text: 'Tohle je jen zkouška v demu. Lávka u nádraží je zavřená, choď přes Husovo náměstí.',
  area: 'nábřeží Berounky',
};

export function PresenterScreen() {
  const state = usePresentationState();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [question, setQuestion] = useState('');
  const [alert, setAlert] = useState(ALERT_PRESET);

  async function run(name: string, action: () => Promise<unknown>, done: string) {
    setBusy(name);
    try {
      await action();
      await pulseNow();
      toast.show(done);
    } catch (e) {
      toast.show(e instanceof Error ? e.message : String(e), { tone: 'error' });
    } finally {
      setBusy(null);
    }
  }

  if (!state) return <p className={styles.muted}>Načítám…</p>;
  if (!state.presenterEnabled) {
    return (
      <main className={styles.page}>
        <h1>Ovládání prezentace</h1>
        <p>Na serveru chybí proměnná PRESENTER_CODE, ovládání je vypnuté.</p>
      </main>
    );
  }
  if (!state.presenter) {
    return (
      <main className={styles.page}>
        <h1>Ovládání prezentace</h1>
        <PresenterLogin onDone={() => void pulseNow()} />
      </main>
    );
  }

  return (
    <main className={styles.page} data-testid="presenter">
      <h1>Ovládání prezentace</h1>
      <p className={styles.muted}>
        <Link to="/displej">Otevřít displej</Link> · <Link to="/displej/kontrola">Kontrola</Link> ·{' '}
        <Link to="/app/rentgen">Přehled rentgenu</Link> ·{' '}
        <Link to="/app/kdo-to-drzi">Kdo to drží</Link>
      </p>

      <Card title="Scéna na displeji">
        <div className={styles.buttons} role="group" aria-label="Scéna na displeji">
          {(Object.keys(SCENE_LABELS) as Scene[]).map((scene) => (
            <Button
              key={scene}
              variant={state.scene === scene ? 'primary' : 'outline'}
              aria-pressed={state.scene === scene}
              disabled={busy !== null}
              onClick={() =>
                void run(
                  'scene',
                  () => control('scene', { scene }),
                  `Na displeji: ${SCENE_LABELS[scene]}`,
                )
              }
            >
              {SCENE_LABELS[scene]}
            </Button>
          ))}
        </div>
        <p className={styles.muted}>Uvnitř je teď {state.inside} telefonů.</p>
      </Card>

      <Card title="Krizové upozornění">
        <div className={styles.stack}>
          <Field
            label="Nadpis"
            value={alert.title}
            onChange={(e) => setAlert({ ...alert, title: e.target.value })}
          />
          <Field
            label="Text"
            value={alert.text}
            onChange={(e) => setAlert({ ...alert, text: e.target.value })}
          />
          <div className={styles.buttons}>
            <Button
              variant="accent"
              disabled={busy !== null || !alert.title || !alert.text}
              onClick={() =>
                void run(
                  'alert',
                  () => control('alert', { ...alert, minutes: 30 }),
                  'Upozornění je venku. Na displeji přebije všechno.',
                )
              }
            >
              Vydat upozornění na 30 minut
            </Button>
            <Button
              variant="outline"
              disabled={busy !== null}
              onClick={() =>
                void run('alert-clear', () => control('alert/clear'), 'Upozornění jsou odvolaná.')
              }
            >
              Odvolat upozornění
            </Button>
          </div>
        </div>
      </Card>

      <Card title="Otázka týdne">
        <div className={styles.stack}>
          <Field
            label="Otázka (prázdné = připravená)"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
          <Button
            disabled={busy !== null}
            onClick={() =>
              void run(
                'weekly',
                () => control('weekly', { question, minutes: 20 }),
                'Otázka týdne běží 20 minut.',
              )
            }
          >
            Spustit otázku týdne
          </Button>
        </div>
      </Card>

      <Card title="Prahy a čas">
        <div className={styles.buttons}>
          <Button
            variant={state.lowThresholds ? 'primary' : 'outline'}
            aria-pressed={state.lowThresholds}
            disabled={busy !== null}
            onClick={() =>
              void run(
                'thresholds',
                () => control('thresholds', { low: !state.lowThresholds }),
                state.lowThresholds ? 'Prahy jsou zpátky.' : 'Výsledky a návrhy od tří lidí.',
              )
            }
          >
            {state.lowThresholds ? 'Prahy sníženy na 3' : 'Snížit prahy na 3'}
          </Button>
          {[1, 10, 60].map((speed) => (
            <Button
              key={speed}
              variant={state.clockSpeed === speed ? 'primary' : 'outline'}
              aria-pressed={state.clockSpeed === speed}
              disabled={busy !== null}
              onClick={() =>
                void run('clock', () => control('clock', { speed }), `Čas běží ${speed}×.`)
              }
            >
              Čas {speed}×
            </Button>
          ))}
        </div>
        <p className={styles.muted}>
          Zrychlený čas posune hodiny v telefonech (parkování, přehled dne) a město má na odpověď k
          návrhu minutu místo měsíce.
        </p>
      </Card>

      <Card title="Pověření provozovatele">
        <div className={styles.buttons}>
          {Object.entries(state.operator).map(([instance, active]) => (
            <Button
              key={instance}
              variant={active ? 'outline' : 'accent'}
              disabled={busy !== null}
              onClick={() =>
                void run(
                  'operator',
                  () => control('operator', { instance, action: active ? 'revoke' : 'renew' }),
                  active ? 'Pověření je odebrané, zápisy stojí.' : 'Nové pověření, zápisy jedou.',
                )
              }
            >
              {instance === 'beroun' ? 'Beroun' : 'Králův Dvůr'}:{' '}
              {active ? 'odebrat pověření' : 'vydat nové pověření'}
            </Button>
          ))}
        </div>
      </Card>

      <Card title="Reset">
        <p>
          Vrátí data do výchozího stavu a všechny připojené telefony na začátek.
          {state.resetAt ? ` Naposledy ${formatDate(state.resetAt)}.` : ''}
        </p>
        <Button
          variant="accent"
          disabled={busy !== null}
          onClick={() => {
            if (!window.confirm('Opravdu vrátit celé demo do výchozího stavu?')) return;
            void run('reset', () => control('reset'), 'Demo je zpátky na začátku.');
          }}
        >
          {busy === 'reset' ? 'Resetuju…' : 'Resetovat demo'}
        </Button>
      </Card>

      <Card title="Kontrola">
        <PreflightList />
      </Card>
      <p>
        <Button
          variant="ghost"
          onClick={() =>
            void presentationCall('/presenter', { method: 'DELETE' }).then(() => pulseNow())
          }
        >
          Zamknout ovládání
        </Button>
      </p>
    </main>
  );
}
