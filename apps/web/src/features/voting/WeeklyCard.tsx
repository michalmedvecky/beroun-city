import { Card } from '@beroun/ui';
import { Link } from 'react-router';
import { useDemoState } from '../../demo/DemoState';
import { useWeekly } from './hooks';
import { HiddenResults, ResultsView } from './PollParts';
import { VoteBox } from './VoteBox';
import styles from './voting.module.css';

/**
 * The weekly question as a card: for the morning overview (package 08) and the
 * display (package 14). Live: the number of participants changes as people vote.
 */
export function WeeklyQuestionCard({
  instance,
  compact = false,
}: {
  instance?: string;
  compact?: boolean;
}) {
  const demo = useDemoState();
  const { data: poll, error, reload } = useWeekly(instance ?? demo.instance);
  return (
    <Card title="Otázka týdne" data-testid="weekly-card">
      {error ? <p className={styles.error}>{error}</p> : null}
      {!poll ? (
        <p className={styles.meta}>{error ? '' : 'Tenhle týden žádná otázka není.'}</p>
      ) : (
        <div className={styles.stack}>
          <p>
            <strong>{poll.question}</strong>
          </p>
          {poll.results ? (
            <ResultsView poll={poll} results={poll.results} />
          ) : (
            <HiddenResults poll={poll} />
          )}
          {compact ? null : <VoteBox poll={poll} onVoted={reload} />}
          <Link to={`/app/rozhodovani/hlasovani/${poll.hash}`} className={styles.meta}>
            Podrobnosti a seznam hlasů
          </Link>
        </div>
      )}
    </Card>
  );
}

/** Only the count, for the display. It follows live changes. */
export function LiveParticipants({ instance }: { instance?: string }) {
  const demo = useDemoState();
  const { data: poll } = useWeekly(instance ?? demo.instance);
  return (
    <p data-testid="live-participants" aria-live="polite">
      {poll ? `${poll.title}: ${poll.participants} lidí už hlasovalo` : ''}
    </p>
  );
}
