import { Button, Card, Field, Tag, useToast } from '@beroun/ui';
import { useEffect, useState } from 'react';
import { useDemoState } from '../../demo/DemoState';
import { useIdentity } from '../../identity/useIdentity';
import { useRecords } from '../../records/useRecords';
import { KIND_LABELS, formatDateTime, votingCall, type PollKind } from './api';
import { usePolls, useProposals } from './hooks';
import { DebtTag } from './PollParts';
import { Back } from './PollScreen';
import styles from './voting.module.css';
import { AppHead } from '../../visual/AppHead';

const CLOSES: { id: string; label: string; ms: number }[] = [
  { id: 'sec5', label: 'za 5 vteřin (na ukázku)', ms: 5_000 },
  { id: 'sec20', label: 'za 20 vteřin (na ukázku)', ms: 20_000 },
  { id: 'min', label: 'za minutu (na ukázku)', ms: 60_000 },
  { id: 'hour', label: 'za hodinu', ms: 3_600_000 },
  { id: 'day', label: 'za den', ms: 86_400_000 },
  { id: 'week', label: 'za týden', ms: 7 * 86_400_000 },
  { id: 'month', label: 'za 30 dní', ms: 30 * 86_400_000 },
];

const RESPOND: { id: string; label: string; ms: number }[] = [
  { id: 'demo', label: '10 vteřin po uzávěrce (na ukázku)', ms: 10_000 },
  { id: 'min', label: 'minutu po uzávěrce (na ukázku)', ms: 60_000 },
  { id: 'week', label: '7 dní po uzávěrce', ms: 7 * 86_400_000 },
  { id: 'month', label: '30 dní po uzávěrce', ms: 30 * 86_400_000 },
];

function useInstitutionNames(ids: string[], instance: string) {
  const [names, setNames] = useState<Record<string, string>>({});
  const key = ids.join(',');
  useEffect(() => {
    let active = true;
    void Promise.all(
      ids.map((id) =>
        votingCall<{ name: string }>(
          'GET',
          `/institutions/${encodeURIComponent(id)}?instance=${instance}`,
        )
          .then((r) => [id, r.name] as const)
          .catch(() => [id, id] as const),
      ),
    ).then((pairs) => active && setNames(Object.fromEntries(pairs)));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, instance]);
  return names;
}

function CommitmentForm({
  subject,
  institution,
  onDone,
}: {
  subject: string;
  institution: string;
  onDone: () => void;
}) {
  const { create, instance } = useRecords();
  const toast = useToast();
  const [text, setText] = useState('');
  const [status, setStatus] = useState<'planned' | 'inProgress' | 'done' | 'declined'>('planned');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await create(
        'commitment',
        { subject, text: text.trim(), status },
        { actingFor: institution, instance },
      );
      setText('');
      toast.show('Závazek je zapsaný a veřejný.');
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Zápis se nepovedl.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className={styles.stack}
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <label className={styles.formLabel}>
        Co s tím uděláme
        <textarea
          className={styles.textarea}
          rows={3}
          value={text}
          maxLength={3000}
          onChange={(e) => setText(e.target.value)}
          data-testid="commitment-input"
        />
      </label>
      <label className={styles.formLabel}>
        Stav
        <select
          className={styles.select}
          value={status}
          onChange={(e) => setStatus(e.target.value as typeof status)}
        >
          <option value="planned">plánujeme</option>
          <option value="inProgress">děláme</option>
          <option value="done">hotovo</option>
          <option value="declined">neuděláme</option>
        </select>
      </label>
      {error ? (
        <p className={styles.error} role="alert" data-testid="error">
          {error}
        </p>
      ) : null}
      <Button
        type="submit"
        variant="accent"
        disabled={busy || !text.trim()}
        data-testid="commitment-submit"
      >
        Zapsat závazek
      </Button>
    </form>
  );
}

function PollForm({ institution, onCreated }: { institution: string; onCreated: () => void }) {
  const { create, instance } = useRecords();
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [question, setQuestion] = useState('');
  const [kind, setKind] = useState<PollKind>('other');
  const [optionsText, setOptionsText] = useState('Ano\nNe');
  const [mode, setMode] = useState<'single' | 'multiple' | 'points'>('single');
  const [points, setPoints] = useState(10);
  const [minTier, setMinTier] = useState<'resident' | 'citizen'>('resident');
  const [both, setBoth] = useState(false);
  const [closes, setCloses] = useState('day');
  const [respond, setRespond] = useState('week');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const budget = kind === 'budget' || kind === 'youthBudget';

  function onKind(next: PollKind) {
    setKind(next);
    if (next === 'budget' || next === 'youthBudget') {
      setMode('multiple');
      setOptionsText('Lavičky u řeky | 120000\nStromy na náměstí | 80000');
    } else setMode('single');
    if (next === 'weekly') setCloses('week');
    if (next === 'regional') setBoth(true);
  }

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const lines = optionsText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      const options = lines.map((line, i) => {
        const [label = '', amount] = line.split('|').map((p) => p.trim());
        const sum = Number((amount ?? '').replace(/\s/g, ''));
        return {
          id: `o${i + 1}`,
          label,
          ...(budget && Number.isFinite(sum) && sum > 0 ? { amount: sum } : {}),
        };
      });
      const now = Date.now();
      const closeMs = CLOSES.find((c) => c.id === closes)?.ms ?? 86_400_000;
      const respondMs = RESPOND.find((c) => c.id === respond)?.ms ?? 0;
      const closesAt = new Date(now + closeMs);
      await create(
        'poll',
        {
          title: title.trim(),
          question: question.trim(),
          kind,
          options,
          mode,
          ...(mode === 'points' ? { points } : {}),
          eligibility: {
            minTier,
            instances: both ? ['beroun', 'kralovy-dvur'] : [instance],
            ...(kind === 'youthBudget' ? { ageGroups: ['13to15', '15to18'] } : {}),
          },
          opensAt: new Date(now - 120_000).toISOString(),
          closesAt: closesAt.toISOString(),
          ...(kind === 'weekly' ? {} : { resultsAt: closesAt.toISOString() }),
          respondBy: new Date(closesAt.getTime() + respondMs).toISOString(),
        },
        { actingFor: institution, instance },
      );
      setTitle('');
      setQuestion('');
      toast.show('Hlasování je vypsané.');
      onCreated();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Vypsání se nepovedlo.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Vypsat hlasování">
      <form
        className={styles.stack}
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <Field
          label="Název"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={200}
          data-testid="poll-title"
        />
        <label className={styles.formLabel}>
          Otázka
          <textarea
            className={styles.textarea}
            rows={2}
            value={question}
            maxLength={1000}
            onChange={(e) => setQuestion(e.target.value)}
            data-testid="poll-question"
          />
        </label>
        <label className={styles.formLabel}>
          Druh
          <select
            className={styles.select}
            value={kind}
            onChange={(e) => onKind(e.target.value as PollKind)}
            data-testid="poll-kind"
          >
            {(Object.keys(KIND_LABELS) as PollKind[]).map((k) => (
              <option key={k} value={k}>
                {KIND_LABELS[k]}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.formLabel}>
          Možnosti (každá na řádek{budget ? ', částka za svislítkem' : ''})
          <textarea
            className={styles.textarea}
            rows={4}
            value={optionsText}
            onChange={(e) => setOptionsText(e.target.value)}
            data-testid="poll-options"
          />
        </label>
        <label className={styles.formLabel}>
          Jak se hlasuje
          <select
            className={styles.select}
            value={mode}
            onChange={(e) => setMode(e.target.value as typeof mode)}
          >
            <option value="single">jedna možnost</option>
            <option value="multiple">víc možností</option>
            <option value="points">rozdělení bodů</option>
          </select>
        </label>
        {mode === 'points' ? (
          <Field
            label="Počet bodů"
            type="number"
            min={1}
            value={points}
            onChange={(e) => setPoints(Number(e.target.value))}
          />
        ) : null}
        <label className={styles.formLabel}>
          Kdo smí hlasovat
          <select
            className={styles.select}
            value={minTier}
            onChange={(e) => setMinTier(e.target.value as typeof minTier)}
          >
            <option value="resident">od stupně „bydlí v obci“</option>
            <option value="citizen">jen občané</option>
          </select>
        </label>
        <label className={styles.option}>
          <input type="checkbox" checked={both} onChange={(e) => setBoth(e.target.checked)} />
          <span className={styles.optionText}>Hlasují lidé z Berouna i Králova Dvora</span>
        </label>
        {kind === 'youthBudget' ? (
          <p className={styles.meta}>
            Mládežnický rozpočet: hlasují jen 13 až 18 let podle neveřejného potvrzení věku.
          </p>
        ) : null}
        <label className={styles.formLabel}>
          Hlasování skončí
          <select
            className={styles.select}
            value={closes}
            onChange={(e) => setCloses(e.target.value)}
            data-testid="poll-closes"
          >
            {CLOSES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.formLabel}>
          Instituce odpoví
          <select
            className={styles.select}
            value={respond}
            onChange={(e) => setRespond(e.target.value)}
            data-testid="poll-respond"
          >
            {RESPOND.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        {error ? (
          <p className={styles.error} role="alert" data-testid="error">
            {error}
          </p>
        ) : null}
        <Button
          type="submit"
          variant="accent"
          disabled={busy || !title.trim() || !question.trim()}
          data-testid="poll-submit"
        >
          Vypsat hlasování
        </Button>
      </form>
    </Card>
  );
}

export default function Workplace() {
  const { instance } = useDemoState();
  const { info, identity } = useIdentity();
  const memberships = (info?.memberships ?? []).filter(
    (m) => m.role === 'admin' || m.role === 'member',
  );
  const names = useInstitutionNames(
    memberships.map((m) => m.institution),
    instance,
  );
  const [chosen, setChosen] = useState<string | null>(null);
  const institution = chosen ?? memberships[0]?.institution ?? null;
  const polls = usePolls(instance);
  const proposals = useProposals(instance);
  const mine = (polls.data?.polls ?? []).filter((p) => p.institution?.id === institution);

  if (!identity) return <p className={styles.meta}>Načítám…</p>;
  if (!institution) {
    return (
      <div className={styles.stack}>
        <Back />
        <AppHead motif="square">Pracoviště: hlasování</AppHead>
        <p className={styles.note} data-testid="workplace-denied">
          Tohle je pro členy institucí. Nejsi členem žádné. Přepni se v rolích třeba na Úřednici,
          nebo si instituci založ v sekci Já a ověření.
        </p>
      </div>
    );
  }
  return (
    <div className={styles.stack}>
      <Back />
      <AppHead motif="square">Pracoviště: hlasování</AppHead>
      {memberships.length > 1 ? (
        <label className={styles.formLabel}>
          Za instituci
          <select
            className={styles.select}
            value={institution}
            onChange={(e) => setChosen(e.target.value)}
          >
            {memberships.map((m) => (
              <option key={m.institution} value={m.institution}>
                {names[m.institution] ?? m.institution}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <p className={styles.lead} data-testid="workplace-institution">
          Píšeš za: <strong>{names[institution] ?? '…'}</strong>
        </p>
      )}
      <PollForm institution={institution} onCreated={polls.reload} />
      <Card title="Naše hlasování a závazky">
        {mine.length === 0 ? (
          <p className={styles.meta}>Instituce zatím nevypsala žádné hlasování.</p>
        ) : null}
        <ul className={styles.list}>
          {mine.map((poll) => (
            <li
              key={poll.hash}
              className={styles.stack}
              data-testid="own-poll"
              data-title={poll.title}
            >
              <strong>{poll.title}</strong>
              <div className={styles.row}>
                <DebtTag debt={poll.debt} commitment={poll.commitment} />
                <span className={styles.meta}>
                  {poll.phase === 'closed' ? 'skončilo' : `do ${formatDateTime(poll.closesAt)}`}
                  {poll.respondBy ? `, odpověď do ${formatDateTime(poll.respondBy)}` : ''}
                </span>
              </div>
              {poll.commitment ? (
                <p className={styles.meta}>
                  <Tag tone="success">hotovo</Tag> {poll.commitment.text}
                </p>
              ) : (
                <CommitmentForm
                  subject={poll.hash}
                  institution={institution}
                  onDone={polls.reload}
                />
              )}
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Návrhy občanů k odpovědi">
        {(proposals.data?.proposals ?? []).length === 0 ? (
          <p className={styles.meta}>Žádné návrhy.</p>
        ) : null}
        <ul className={styles.list}>
          {proposals.data?.proposals.map((proposal) => (
            <li
              key={proposal.hash}
              className={styles.stack}
              data-testid="own-proposal"
              data-title={proposal.title}
            >
              <strong>{proposal.title}</strong>
              <div className={styles.row}>
                <span className={styles.meta}>
                  {proposal.signatures} z {proposal.threshold} podpisů
                </span>
                <DebtTag debt={proposal.debt} commitment={proposal.commitment} />
              </div>
              {proposal.commitment ? (
                <p className={styles.meta}>{proposal.commitment.text}</p>
              ) : (
                <CommitmentForm
                  subject={proposal.hash}
                  institution={institution}
                  onDone={proposals.reload}
                />
              )}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
