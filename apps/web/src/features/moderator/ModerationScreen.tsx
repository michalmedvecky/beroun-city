import type { BodyOf } from '@beroun/records';
import { Button, Card, Tag, useToast } from '@beroun/ui';
import { useCallback, useEffect, useState } from 'react';
import { useDemoState } from '../../demo/DemoState';
import { useIdentity } from '../../identity/useIdentity';
import { useRecords } from '../../records/useRecords';
import { useDepartments } from '../office/api';
import { moderatorApi, type AppealView, type ModerationRules, type ModerationStatus } from './api';
import styles from './moderator.module.css';

const MODE_WORDS: Record<ModerationRules['mode'], string> = {
  openai: 'AI moderátor (OpenAI)',
  wordList: 'zástupka podle seznamu slov (bez AI)',
  none: 'nikdo, příspěvky čekají ve frontě',
};

function nameOf(rules: ModerationRules | null, value: string): string {
  return rules?.rules.find((r) => r.value === value)?.name ?? value;
}

/** `/app/moderace`: public rules, the moderator's queue and appeals decided by a person. */
export default function ModerationScreen() {
  const { instance } = useDemoState();
  const identity = useIdentity();
  const { create } = useRecords();
  const toast = useToast();
  const { departments } = useDepartments();
  const [rules, setRules] = useState<ModerationRules | null>(null);
  const [status, setStatus] = useState<ModerationStatus | null>(null);
  const [appeals, setAppeals] = useState<AppealView[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mine = new Set((identity.info?.memberships ?? []).map((m) => m.institution));
  const office = departments.find((d) => mine.has(d.id));

  const load = useCallback(async () => {
    try {
      const [r, s, a] = await Promise.all([
        moderatorApi.rules(),
        moderatorApi.status(),
        moderatorApi.appeals(instance),
      ]);
      setRules(r);
      setStatus(s);
      setAppeals(a.appeals);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Moderace teď neodpovídá.');
    }
  }, [instance]);

  useEffect(() => {
    const first = setTimeout(() => void load(), 0);
    const timer = setInterval(() => void load(), 5000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [load]);

  async function decide(view: AppealView, confirm: boolean) {
    if (!office || !view.subject) return;
    setBusy(true);
    try {
      await create(
        'label',
        confirm
          ? {
              subject: view.subject.hash,
              value: view.label.value as BodyOf<'label'>['value'],
              reason: `Člověk s rolí moderátora (${office.name}) po odvolání štítek potvrdil.`,
            }
          : {
              subject: view.subject.hash,
              value: 'ok',
              negates: view.label.hash,
              reason: `Člověk s rolí moderátora (${office.name}) po odvolání štítek zrušil.`,
            },
        { actingFor: office.id },
      );
      toast.show(
        confirm
          ? 'Štítek zůstává, rozhodnutí je podepsané.'
          : 'Štítek je zrušený, příspěvek se ukazuje.',
      );
      await load();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Rozhodnutí se nepovedlo uložit.');
    } finally {
      setBusy(false);
    }
  }

  const open = appeals.filter((a) => !a.decision);
  const closed = appeals.filter((a) => a.decision);

  return (
    <div className={styles.stack}>
      <h1 className={styles.title}>Moderace</h1>
      <p className={styles.lead}>
        Moderátor příspěvky nemaže. Dá jim štítek s důvodem a aplikace podle něj příspěvek schová za
        upozornění. Autor se může odvolat k člověku.
      </p>
      {error ? <p role="alert">{error}</p> : null}

      <Card title="Kdo teď rozhoduje">
        <p data-testid="moderation-mode">{status ? MODE_WORDS[status.mode] : 'Zjišťuju…'}</p>
        {rules?.model ? (
          <p className={styles.meta}>
            Model: {rules.model}. Pravidla: {rules.version}.
          </p>
        ) : null}
        {status ? (
          <p className={styles.meta}>
            Ve frontě čeká {status.queue.count}{' '}
            {status.queue.count === 1
              ? 'příspěvek'
              : status.queue.count >= 2 && status.queue.count <= 4
                ? 'příspěvky'
                : 'příspěvků'}
            .{status.queue.lastError ? ' API teď nejde, příspěvky jsou mezitím vidět.' : ''}
          </p>
        ) : null}
      </Card>

      <Card title="Pravidla (veřejná)">
        <ul className={styles.list}>
          {rules?.rules.map((r) => (
            <li key={r.value}>
              <strong>{r.name}</strong>: {r.rule}
            </li>
          ))}
        </ul>
      </Card>

      <Card title={`Odvolání čekající na člověka (${open.length})`}>
        {!office ? (
          <p className={styles.meta}>
            Rozhodovat smí člověk s rolí moderátora: v demu člen úřadu nebo odboru (třeba postava
            Úřednice).
          </p>
        ) : (
          <p className={styles.meta}>Rozhoduješ za: {office.name}.</p>
        )}
        {open.length === 0 ? <p className={styles.meta}>Žádné odvolání nečeká.</p> : null}
        <ul className={styles.list} data-testid="appeals">
          {open.map((view) => (
            <li key={view.appeal.hash} className={styles.appeal} data-testid="appeal">
              <p className={styles.post}>
                {view.subject?.text ?? 'Příspěvek už není k dispozici.'}
              </p>
              <div className={styles.row}>
                <Tag tone="warn">{nameOf(rules, view.label.value)}</Tag>
                <span className={styles.meta}>
                  {view.label.byAgent ? 'vydal AI moderátor' : 'vydal člověk'}
                </span>
              </div>
              {view.label.reason ? <p className={styles.meta}>Důvod: {view.label.reason}</p> : null}
              <p>
                <strong>Odvolání autora:</strong> {view.appeal.text}
              </p>
              {office ? (
                <div className={styles.row}>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => void decide(view, true)}
                  >
                    Potvrdit štítek
                  </Button>
                  <Button
                    size="sm"
                    variant="accent"
                    disabled={busy}
                    onClick={() => void decide(view, false)}
                  >
                    Zrušit štítek
                  </Button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      </Card>

      {closed.length ? (
        <Card title="Rozhodnutá odvolání">
          <ul className={styles.list}>
            {closed.map((view) => (
              <li key={view.appeal.hash} className={styles.appeal} data-testid="appeal-decided">
                <p className={styles.post}>
                  {view.subject?.text ?? 'Příspěvek už není k dispozici.'}
                </p>
                <p className={styles.meta}>
                  {view.decision?.cancels ? 'Štítek zrušen.' : 'Štítek potvrzen.'}{' '}
                  {view.decision?.reason ?? ''}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}
