import { Button, Tag, useXRayReport } from '@beroun/ui';
import { useState } from 'react';
import { Link } from 'react-router';
import { useIdentity } from '../../identity/useIdentity';
import {
  AGE_LABELS,
  KIND_LABELS,
  PHASE_LABELS,
  TIER_WORDS,
  formatDateTime,
  votingCall,
  type DebtState,
  type PollSummary,
  type Results,
  type Tally,
  type VotesResponse,
} from './api';
import { useReceipt } from './VoteBox';
import { recountPoll, type Recount } from './recount';
import styles from './voting.module.css';

export const LIMITS_TEXT =
  'Není to pro volby ani referendum. Kdo hlasuje z gauče, může svůj hlas někomu ukázat nebo prodat, a to žádná technika nevyřeší. Hodí se na ptaní se, ne na rozhodování o moci.';

export function Limits() {
  return (
    <p className={styles.note} data-testid="voting-limits">
      <strong>Poctivé omezení.</strong> {LIMITS_TEXT}
    </p>
  );
}

export function DebtTag({
  debt,
  commitment,
}: {
  debt: DebtState;
  commitment?: PollSummary['commitment'];
}) {
  if (debt === 'overdue') return <Tag tone="warn">dluh: bez odpovědi po termínu</Tag>;
  if (debt === 'open') return <Tag>čeká na odpověď instituce</Tag>;
  if (debt === 'fulfilled') {
    return (
      <Tag tone="success">{commitment?.status === 'done' ? 'splněno' : 'instituce odpověděla'}</Tag>
    );
  }
  return null;
}

export function PhaseTag({ poll }: { poll: PollSummary }) {
  return <Tag tone={poll.phase === 'open' ? 'accent' : 'neutral'}>{PHASE_LABELS[poll.phase]}</Tag>;
}

/** Who may vote, in a sentence. */
export function eligibilityText(poll: PollSummary): string {
  const towns =
    poll.eligibility.instances.length > 1 ? 'lidé z více obcí' : `lidé z obce ${poll.instanceName}`;
  const tier = TIER_WORDS[poll.eligibility.effectiveMinTier] ?? poll.eligibility.effectiveMinTier;
  const ages = poll.eligibility.ageGroups?.length
    ? `, věk: ${poll.eligibility.ageGroups.map((a) => AGE_LABELS[a] ?? a).join(', ')} (podle neveřejného potvrzení, ne podle profilu)`
    : '';
  return `Hlasují ${towns} od stupně „${tier}“${ages}.`;
}

export function PollListItem({ poll }: { poll: PollSummary }) {
  return (
    <li>
      <Link
        to={`/app/rozhodovani/hlasovani/${poll.hash}`}
        className={styles.pollLink}
        data-testid="poll-link"
      >
        <span className={styles.row}>
          <Tag tone="accent">{KIND_LABELS[poll.kind]}</Tag>
          <PhaseTag poll={poll} />
          <DebtTag debt={poll.debt} commitment={poll.commitment} />
        </span>
        <strong>{poll.title}</strong>
        <span className={styles.meta}>
          {poll.participants}{' '}
          {poll.participants === 1
            ? 'účastník'
            : poll.participants < 5 && poll.participants > 1
              ? 'účastníci'
              : 'účastníků'}
          {' · '}
          {poll.phase === 'closed' ? 'skončilo' : `do ${formatDateTime(poll.closesAt)}`}
        </span>
      </Link>
    </li>
  );
}

function Bars({ tally, mode, id }: { tally: Tally; mode: PollSummary['mode']; id: string }) {
  const value = (o: Tally['options'][number]) => (mode === 'points' ? o.points : o.votes);
  const max = Math.max(1, ...tally.options.map(value));
  const sum = tally.options.reduce((a, o) => a + value(o), 0);
  return (
    <ul className={styles.bars} data-testid={id}>
      {tally.options.map((option) => (
        <li key={option.id}>
          <div className={styles.barLabel}>
            <span>{option.label}</span>
            <span data-testid={`result-${option.id}`}>
              {value(option)}
              {mode === 'points'
                ? ' bodů'
                : mode === 'multiple'
                  ? ' hlasů'
                  : sum
                    ? ` (${Math.round((value(option) / sum) * 100)} %)`
                    : ''}
            </span>
          </div>
          <div className={styles.barTrack} aria-hidden="true">
            <div className={styles.barFill} style={{ width: `${(value(option) / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ResultsView({ poll, results }: { poll: PollSummary; results: Results }) {
  const towns = Object.entries(results.byInstance);
  return (
    <div className={styles.stack} data-testid="results">
      <Bars tally={results} mode={poll.mode} id="result-bars" />
      <p className={styles.meta}>
        Hlasů celkem: <strong data-testid="results-total">{results.votes}</strong>
      </p>
      {towns.length > 1
        ? towns.map(([instance, tally]) => (
            <div key={instance}>
              <h3 className={styles.meta}>
                <strong>
                  {instance === 'beroun'
                    ? 'Beroun'
                    : instance === 'kralovy-dvur'
                      ? 'Králův Dvůr'
                      : instance}
                </strong>
                {' · '}
                {tally.votes} hlasů
              </h3>
              <Bars tally={tally} mode={poll.mode} id={`result-${instance}`} />
            </div>
          ))
        : null}
      {results.unverifiable ? (
        <p className={styles.meta}>
          Z toho {results.unverifiable} hlasů je z ukázkových dat se zástupným lístkem, který žádný
          klíč nepodepsal.
        </p>
      ) : null}
    </div>
  );
}

/** Below the threshold or before the time of results: only the number of participants. */
export function HiddenResults({ poll }: { poll: PollSummary }) {
  const reason =
    poll.resultsReason === 'threshold'
      ? `Výsledek se ukáže od ${poll.threshold} hlasů. Menší skupina by šla v hlasech poznat.`
      : `Výsledek se ukáže po uzávěrce (${formatDateTime(poll.resultsAt ?? poll.closesAt)}).`;
  return (
    <div className={styles.stack} data-testid="results-hidden">
      <p>
        Zatím se zúčastnilo <strong data-testid="participants">{poll.participants}</strong>{' '}
        {poll.participants === 1 ? 'člověk' : 'lidí'}.
      </p>
      <p className={styles.meta}>{reason}</p>
    </div>
  );
}

function downloadJson(name: string, data: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

/** Public list of votes, download and "přepočítat u mě". Only exists once the result may be shown. */
export function VotesList({ poll }: { poll: PollSummary }) {
  const { identity } = useIdentity();
  const { receipt } = useReceipt(poll.hash);
  const report = useXRayReport();
  const [data, setData] = useState<VotesResponse | null>(null);
  const [recount, setRecount] = useState<Recount | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load(): Promise<VotesResponse | null> {
    setBusy(true);
    setError(null);
    try {
      const response = await votingCall<VotesResponse>('GET', `/polls/${poll.hash}/votes`);
      setData(response);
      if (response.votes?.[0]) {
        report({
          action: 'read',
          type: 'city.beroun.vote.vote',
          record: response.votes.slice(0, 3),
          signedBy: 'jednorázové klíče, každý jen pro jeden hlas',
        });
      }
      return response;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Načtení se nepovedlo.');
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function doRecount() {
    const response = data?.visible ? data : await load();
    if (!response) return;
    setBusy(true);
    setError(null);
    try {
      setRecount(await recountPoll(poll, response));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Přepočet se nepovedl.');
    } finally {
      setBusy(false);
    }
  }

  const votes = data?.votes ?? null;
  const labels = new Map(poll.options.map((o) => [o.id, o.label]));
  return (
    <div className={styles.stack}>
      <div className={styles.row}>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void load()}
          disabled={busy}
          data-testid="votes-load"
        >
          Ukázat seznam hlasů
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void doRecount()}
          disabled={busy}
          data-testid="recount"
        >
          Přepočítat u mě
        </Button>
        {votes ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => downloadJson(`hlasy-${poll.hash.slice(0, 12)}.json`, data)}
            data-testid="votes-download"
          >
            Stáhnout seznam
          </Button>
        ) : null}
      </div>
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      {recount ? (
        <div className={styles.stack} data-testid="recount-result" aria-live="polite">
          <p className={recount.matchesServer ? undefined : styles.error}>
            {recount.matchesServer
              ? `Přepočítal(a) jsi to u sebe a vyšlo to stejně jako na serveru: ${recount.total} hlasů.`
              : `Přepočet u tebe se liší od serveru: ${recount.differences.join('; ')}.`}
          </p>
          <p className={styles.meta}>
            Podpis lístku sedí u {recount.verified} hlasů
            {recount.placeholders
              ? `, ${recount.placeholders} má zástupný lístek z ukázkových dat (nejde ověřit klíčem)`
              : ''}
            {recount.rejected
              ? `, ${recount.rejected} jsem nepočítal(a), protože lístek nebyl platný nebo se opakoval`
              : ''}
            . Lístků vydaných: {data?.participants ?? poll.participants}.
            {recount.total > (data?.participants ?? poll.participants)
              ? ' Pozor: hlasů je víc než vydaných lístků, to by nemělo být.'
              : ' Hlasů není víc než vydaných lístků, jak to má být.'}
          </p>
        </div>
      ) : null}
      {votes ? (
        <ul className={styles.votes} data-testid="votes-list" aria-label="Seznam hlasů">
          {votes.map((vote) => (
            <li
              key={vote.hash}
              className={receipt?.voteHash === vote.hash ? styles.mine : undefined}
              data-mine={receipt?.voteHash === vote.hash ? 'true' : undefined}
            >
              <span className={styles.mono}>
                {vote.hash.slice(0, 10)}…
                {receipt?.voteHash === vote.hash && identity ? ' ← tvůj hlas' : ''}
              </span>
              <span>
                {vote.choices
                  .map(
                    (c) => `${labels.get(c.option) ?? c.option}${c.points ? ` (${c.points})` : ''}`,
                  )
                  .join(', ')}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {receipt && votes ? (
        <p className={styles.meta} data-testid="receipt-found">
          {votes.some((v) => v.hash === receipt.voteHash)
            ? 'Tvůj hlas je v seznamu, označený.'
            : 'Tvůj hlas v seznamu nenacházím. Zkontroluj potvrzenku.'}
        </p>
      ) : null}
    </div>
  );
}
