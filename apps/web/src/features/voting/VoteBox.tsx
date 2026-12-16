import { useXRayReport } from '@beroun/ui';
import { Button, useToast } from '@beroun/ui';
import { VISIBILITY_LABELS } from '@beroun/records';
import { useCallback, useEffect, useState } from 'react';
import { useIdentity } from '../../identity/useIdentity';
import { votingCall, type PollSummary } from './api';
import { loadReceipt, takeBallotAndVote, type Receipt, type Step } from './ballot';
import styles from './voting.module.css';

const STEPS: { id: Step; label: string }[] = [
  { id: 'ballot', label: '1. Vyzvedávám lístek (že jsi hlasoval(a), bude veřejné)' },
  { id: 'vote', label: '2. Odesílám hlas (volba je bez tvého jména)' },
  { id: 'receipt', label: '3. Potvrzenka je hotová' },
];

function Steps({ current }: { current: Step | null }) {
  const index = current ? STEPS.findIndex((s) => s.id === current) : -1;
  return (
    <ol className={styles.steps} aria-label="Kroky hlasování" data-testid="vote-steps">
      {STEPS.map((step, i) => (
        <li
          key={step.id}
          className={
            i < index || current === 'receipt'
              ? styles.stepDone
              : i === index
                ? styles.stepNow
                : undefined
          }
        >
          <span aria-hidden="true">
            {i < index || current === 'receipt' ? '✓' : i === index ? '…' : '○'}
          </span>
          {step.label}
        </li>
      ))}
    </ol>
  );
}

export function useReceipt(poll: string) {
  const { identity } = useIdentity();
  const [made, setReceipt] = useState<{ key: string; receipt: Receipt } | null>(null);
  const key = `${identity}|${poll}`;
  // A receipt made on this screen wins; otherwise the one kept for this identity in this browser.
  const receipt = made?.key === key ? made.receipt : identity ? loadReceipt(identity, poll) : null;
  return { receipt, setReceipt: (value: Receipt) => setReceipt({ key, receipt: value }) };
}

/** Choice and the three steps. One or two taps: choose, then "Hlasovat". */
export function VoteBox({ poll, onVoted }: { poll: PollSummary; onVoted?: () => void }) {
  const { identity, instance } = useIdentity();
  const toast = useToast();
  const report = useXRayReport();
  const { receipt, setReceipt } = useReceipt(poll.hash);
  const [picked, setPicked] = useState<Record<string, number>>({});
  const [step, setStep] = useState<Step | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checked, setChecked] = useState<string | null>(null);

  // Is my vote on the server? Ask by the receipt. The answer carries no choice.
  useEffect(() => {
    if (!receipt) return;
    let active = true;
    votingCall<{ found: boolean; receivedAt: string | null }>(
      'GET',
      `/polls/${poll.hash}/receipt/${receipt.voteHash}`,
    )
      .then(
        (r) =>
          active &&
          setChecked(
            r.found
              ? `Server má tvůj hlas od ${new Date(r.receivedAt as string).toLocaleTimeString('cs-CZ')}.`
              : 'Server tenhle hlas nezná.',
          ),
      )
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [receipt, poll.hash]);

  const total = Object.values(picked).reduce((a, b) => a + b, 0);
  const count = Object.keys(picked).length;
  const valid =
    poll.mode === 'points'
      ? total >= 1 && total <= (poll.points ?? 0)
      : poll.mode === 'single'
        ? count === 1
        : count >= 1;

  const choose = useCallback(
    (id: string, on: boolean) =>
      setPicked((current) => {
        if (poll.mode === 'single') return { [id]: 1 };
        const next = { ...current };
        if (on) next[id] = 1;
        else delete next[id];
        return next;
      }),
    [poll.mode],
  );

  const setPoints = (id: string, value: number) =>
    setPicked((current) => {
      const next = { ...current };
      if (value <= 0) delete next[id];
      else next[id] = value;
      return next;
    });

  async function cast() {
    setBusy(true);
    setError(null);
    try {
      const choices = Object.entries(picked).map(([option, points]) =>
        poll.mode === 'points' ? { option, points } : { option },
      );
      const eligible = poll.eligibilityForMe?.instance ?? instance;
      const result = await takeBallotAndVote({
        poll: poll.hash,
        instance: eligible,
        choices,
        onStep: setStep,
      });
      for (const item of [result.issuanceItem, result.voteItem]) {
        if (!item) continue;
        report({
          action: 'created',
          type: item.record.$type,
          record: {
            otisk: item.hash,
            viditelnost: VISIBILITY_LABELS[item.record.visibility],
            prijato: item.receivedAt,
            zaznam: item.record,
          },
          signedBy: item.record.$type.endsWith('ballotIssuance')
            ? `agent vydavatel lístků ${item.record.author}`
            : `jednorázový klíč ${item.record.author.slice(0, 22)}… (vznikl jen pro tenhle hlas, v záznamu není tvoje identita)`,
        });
      }
      setReceipt(result.receipt);
      toast.show('Hlas je odeslaný. Potvrzenku máš dole.');
      onVoted?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Hlasování se nepovedlo.');
    } finally {
      setBusy(false);
    }
  }

  if (receipt) {
    return (
      <div data-testid="receipt" className={styles.stack}>
        <Steps current="receipt" />
        <p>
          <strong>Hlasoval(a) jsi.</strong> Tohle je tvoje potvrzenka (otisk hlasu). Podle ní svůj
          hlas najdeš v seznamu hlasů, až se zveřejní.
        </p>
        <p className={styles.mono} data-testid="receipt-hash">
          {receipt.voteHash}
        </p>
        {checked ? <p className={styles.meta}>{checked}</p> : null}
      </div>
    );
  }
  if (poll.phase !== 'open') {
    return (
      <p className={styles.meta} data-testid="vote-blocked">
        {poll.phase === 'upcoming' ? 'Hlasování ještě nezačalo.' : 'Hlasování skončilo.'}
      </p>
    );
  }
  if (!identity) return <p className={styles.meta}>Chvilku, připravuju tvou identitu…</p>;
  if (poll.eligibilityForMe && !poll.eligibilityForMe.eligible) {
    return (
      <p className={styles.note} data-testid="vote-blocked">
        {poll.eligibilityForMe.reason}
      </p>
    );
  }
  return (
    <form
      className={styles.stack}
      onSubmit={(event) => {
        event.preventDefault();
        if (valid && !busy) void cast();
      }}
    >
      <fieldset className={styles.options}>
        <legend className={styles.meta}>
          {poll.mode === 'single'
            ? 'Vyber jednu možnost'
            : poll.mode === 'multiple'
              ? 'Vyber, co chceš podpořit (jedno nebo víc)'
              : `Rozděl ${poll.points} bodů (zbývá ${(poll.points ?? 0) - total})`}
        </legend>
        {poll.options.map((option) =>
          poll.mode === 'points' ? (
            <div
              key={option.id}
              className={`${styles.option} ${picked[option.id] ? styles.optionSelected : ''}`}
            >
              <span className={styles.optionText}>
                {option.label}
                {option.amount ? ` · ${option.amount.toLocaleString('cs-CZ')} Kč` : ''}
              </span>
              <span className={styles.stepper}>
                <Button
                  size="sm"
                  variant="outline"
                  aria-label={`Ubrat bod: ${option.label}`}
                  onClick={() => setPoints(option.id, (picked[option.id] ?? 0) - 1)}
                  disabled={!picked[option.id]}
                >
                  −
                </Button>
                <output aria-label={`Body: ${option.label}`}>{picked[option.id] ?? 0}</output>
                <Button
                  size="sm"
                  variant="outline"
                  aria-label={`Přidat bod: ${option.label}`}
                  onClick={() => setPoints(option.id, (picked[option.id] ?? 0) + 1)}
                  disabled={total >= (poll.points ?? 0)}
                >
                  +
                </Button>
              </span>
            </div>
          ) : (
            <label
              key={option.id}
              className={`${styles.option} ${picked[option.id] ? styles.optionSelected : ''}`}
            >
              <input
                type={poll.mode === 'single' ? 'radio' : 'checkbox'}
                name={`vote-${poll.hash}`}
                checked={!!picked[option.id]}
                onChange={(event) => choose(option.id, event.target.checked)}
              />
              <span className={styles.optionText}>
                {option.label}
                {option.amount ? ` · ${option.amount.toLocaleString('cs-CZ')} Kč` : ''}
              </span>
            </label>
          ),
        )}
      </fieldset>
      {busy ? <Steps current={step} /> : null}
      {error ? (
        <p className={styles.error} role="alert" data-testid="vote-error">
          {error}
        </p>
      ) : null}
      <Button
        type="submit"
        variant="accent"
        block
        disabled={!valid || busy}
        data-testid="vote-submit"
      >
        {busy ? 'Hlasuju…' : 'Hlasovat'}
      </Button>
      <p className={styles.meta}>
        Že sis vzal(a) lístek, bude veřejné. Co jsi zvolil(a), bude v záznamu bez tvého jména. Kroky
        ukáže rentgen.
      </p>
    </form>
  );
}
