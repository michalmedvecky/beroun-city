import { Card, Tag } from '@beroun/ui';
import { Link } from 'react-router';
import { useDemoState } from '../../demo/DemoState';
import { formatDateTime, type DebtInstitution } from './api';
import { useDebts } from './hooks';
import { Back } from './PollScreen';
import styles from './voting.module.css';
import { AppHead } from '../../visual/AppHead';

function InstitutionCard({ institution }: { institution: DebtInstitution }) {
  return (
    <Card
      title={institution.name}
      data-testid="debt-institution"
      data-institution={institution.name}
    >
      <div className={styles.row}>
        {institution.overdue ? (
          <Tag tone="warn" data-testid="debt-overdue">
            dluh: {institution.overdue}
          </Tag>
        ) : (
          <Tag tone="success">bez dluhu</Tag>
        )}
        {institution.open ? <Tag>čeká: {institution.open}</Tag> : null}
        <Tag tone="success">odpovězeno: {institution.fulfilled}</Tag>
        {institution.done ? <Tag tone="success">splněno: {institution.done}</Tag> : null}
      </div>
      <ul className={styles.list}>
        {institution.entries.map((entry) => (
          <li key={entry.hash}>
            <Link
              to={
                entry.kind === 'poll'
                  ? `/app/rozhodovani/hlasovani/${entry.hash}`
                  : '/app/rozhodovani/navrhy'
              }
              className={styles.pollLink}
            >
              <strong>{entry.title}</strong>
              <span className={entry.state === 'overdue' ? styles.debt : styles.meta}>
                {entry.state === 'overdue'
                  ? `Dluh: odpověď měla být do ${formatDateTime(entry.due)}`
                  : entry.state === 'open'
                    ? `Odpoví do ${formatDateTime(entry.due)}`
                    : `Odpovězeno: ${entry.commitment?.text ?? ''}`}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function InstitutionDebts({
  institution,
  instance,
}: {
  institution: string;
  instance?: string;
}) {
  const demo = useDemoState();
  const { data } = useDebts(instance ?? demo.instance);
  const found = data?.institutions.find((i) => i.id === institution);
  if (!found) return null;
  return <InstitutionCard institution={found} />;
}

export default function Debts() {
  const { instance } = useDemoState();
  const { data, error } = useDebts(instance);
  return (
    <div className={styles.stack}>
      <Back />
      <AppHead
        motif="square"
        lead={
          <>
            Ke každému hlasování a ke každému návrhu nad prahem musí instituce veřejně napsat, co s
            tím udělá. Když to po termínu chybí, je to dluh.
          </>
        }
      >
        Co s tím uděláme
      </AppHead>
      {error ? <p className={styles.error}>{error}</p> : null}
      {data && data.institutions.length === 0 ? (
        <p className={styles.meta}>Zatím tu nic není.</p>
      ) : null}
      {data?.institutions.map((institution) => (
        <InstitutionCard key={institution.id} institution={institution} />
      ))}
    </div>
  );
}
