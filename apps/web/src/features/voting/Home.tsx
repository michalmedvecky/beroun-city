import { Card, Icon } from '@beroun/ui';
import { Link } from 'react-router';
import { useDemoState } from '../../demo/DemoState';
import { useIdentity } from '../../identity/useIdentity';
import { useDebts, usePolls, useVotingConfig } from './hooks';
import { Limits, PollListItem } from './PollParts';
import { WeeklyQuestionCard } from './WeeklyCard';
import styles from './voting.module.css';
import { AppHead } from '../../visual/AppHead';

export default function Home() {
  const { instance } = useDemoState();
  const { info } = useIdentity();
  const polls = usePolls(instance);
  const debts = useDebts(instance);
  const config = useVotingConfig();
  const overdue = (debts.data?.institutions ?? []).reduce((sum, i) => sum + i.overdue, 0);
  const member = (info?.memberships ?? []).some((m) => m.role === 'admin' || m.role === 'member');
  const list = (polls.data?.polls ?? []).filter((p) => p.kind !== 'weekly');
  const budgets = list.filter((p) => p.kind === 'budget' || p.kind === 'youthBudget');
  const others = list.filter((p) => p.kind !== 'budget' && p.kind !== 'youthBudget');
  return (
    <div className={styles.stack}>
      <AppHead
        motif="square"
        lead={
          <>
            Jeden ověřený člověk, jeden hlas, výsledek si přepočítá kdokoli. A radnice pokaždé
            řekne, co s ním udělá.
          </>
        }
      >
        Rozhodování
      </AppHead>
      <WeeklyQuestionCard />
      <Card title="Rozpočty">
        <ul className={styles.list} data-testid="budget-list">
          {budgets.map((poll) => (
            <PollListItem key={poll.hash} poll={poll} />
          ))}
        </ul>
        {budgets.length === 0 ? <p className={styles.meta}>Žádný rozpočet teď neběží.</p> : null}
      </Card>
      <Card title="Další hlasování">
        <ul className={styles.list} data-testid="poll-list">
          {others.map((poll) => (
            <PollListItem key={poll.hash} poll={poll} />
          ))}
        </ul>
        {others.length === 0 ? <p className={styles.meta}>Žádné další hlasování.</p> : null}
      </Card>
      <ul className={styles.menu}>
        <li>
          <Link to="/app/rozhodovani/navrhy" className={styles.menuLink}>
            <span className={styles.menuIcon} aria-hidden="true">
              <Icon name="megaphone" />
            </span>
            <span className={styles.menuText}>
              <strong>Návrhy občanů</strong>
              <span className={styles.meta}>Podej návrh nebo ho podpoř podpisem</span>
            </span>
          </Link>
        </li>
        <li>
          <Link to="/app/rozhodovani/zavazky" className={styles.menuLink} data-testid="to-debts">
            <span className={styles.menuIcon} aria-hidden="true">
              <Icon name="people" />
            </span>
            <span className={styles.menuText}>
              <strong>Co s tím uděláme</strong>
              <span className={styles.meta}>
                {overdue ? `Dluhy po termínu: ${overdue}` : 'Závazky a dluhy institucí'}
              </span>
            </span>
          </Link>
        </li>
        {member ? (
          <li>
            <Link
              to="/app/rozhodovani/pracoviste"
              className={styles.menuLink}
              data-testid="to-workplace"
            >
              <span className={styles.menuIcon} aria-hidden="true">
                🗂️
              </span>
              <span className={styles.menuText}>
                <strong>Pracoviště</strong>
                <span className={styles.meta}>Vypsat hlasování, zapsat závazek</span>
              </span>
            </Link>
          </li>
        ) : null}
      </ul>
      <Card title="Pravidla, která teď platí">
        <p className={styles.meta} data-testid="active-config">
          Výsledek se ukáže od {config.data?.resultsThreshold ?? '…'} hlasů. Návrh občanů dostane
          odpověď od {config.data?.proposalThreshold ?? '…'} podpisů.
        </p>
      </Card>
      <Limits />
    </div>
  );
}
