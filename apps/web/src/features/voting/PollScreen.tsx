import { Card } from '@beroun/ui';
import { Link, useParams } from 'react-router';
import { useDemoState } from '../../demo/DemoState';
import { KIND_LABELS, formatDateTime } from './api';
import { usePoll } from './hooks';
import {
  DebtTag,
  HiddenResults,
  Limits,
  PhaseTag,
  ResultsView,
  VotesList,
  eligibilityText,
} from './PollParts';
import { VoteBox } from './VoteBox';
import styles from './voting.module.css';
import { AppHead } from '../../visual/AppHead';

export function Back({ to = '/app/rozhodovani', children = 'Zpátky na Rozhodování' }) {
  return (
    <Link to={to} className={styles.back}>
      ← {children}
    </Link>
  );
}

export default function PollScreen() {
  const { hash = '' } = useParams();
  const { instance } = useDemoState();
  const { data: poll, error, reload } = usePoll(hash, instance);
  if (error && !poll) {
    return (
      <div className={styles.stack}>
        <Back />
        <p className={styles.error} role="alert">
          {error}
        </p>
      </div>
    );
  }
  if (!poll) return <p className={styles.meta}>Načítám…</p>;
  return (
    <div className={styles.stack} data-testid="poll-detail">
      <Back />
      <div>
        <div className={styles.row}>
          <span className={styles.meta}>{KIND_LABELS[poll.kind]}</span>
          <PhaseTag poll={poll} />
        </div>
        <AppHead motif="square" lead={<>{poll.question}</>}>
          {poll.title}
        </AppHead>
      </div>
      <Card title="Hlasuj">
        <p className={styles.meta}>
          {eligibilityText(poll)} Od {formatDateTime(poll.opensAt)} do{' '}
          {formatDateTime(poll.closesAt)}.
        </p>
        <VoteBox poll={poll} onVoted={reload} />
      </Card>
      <Card title="Výsledek">
        {poll.results ? (
          <ResultsView poll={poll} results={poll.results} />
        ) : (
          <HiddenResults poll={poll} />
        )}
        <p className={styles.meta} data-testid="threshold-note">
          Práh pro zveřejnění výsledku: {poll.threshold} hlasů
          {poll.kind === 'weekly' ? ' (u otázky týdne hned po dosažení)' : ' (a po uzávěrce)'}.
        </p>
      </Card>
      {poll.resultsVisible ? (
        <Card title="Seznam hlasů">
          <p className={styles.meta}>
            Seznam je veřejný: každý hlas bez jména a s razítkem lístku. Kdokoli si výsledek
            přepočítá.
          </p>
          <VotesList poll={poll} />
        </Card>
      ) : null}
      <Card title="Co s tím uděláme">
        <div className={styles.row}>
          <DebtTag debt={poll.debt} commitment={poll.commitment} />
          {poll.institution?.name ? (
            <span className={styles.meta}>{poll.institution.name}</span>
          ) : null}
        </div>
        {poll.commitment ? (
          <p data-testid="commitment-text">{poll.commitment.text}</p>
        ) : poll.respondBy ? (
          <p className={styles.meta}>
            Instituce odpoví do {formatDateTime(poll.respondBy)}.{' '}
            {poll.debt === 'overdue' ? (
              <span className={styles.debt}>Termín prošel bez odpovědi.</span>
            ) : null}
          </p>
        ) : null}
      </Card>
      <Limits />
    </div>
  );
}
