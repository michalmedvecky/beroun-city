import { Glyph, Tag } from '@beroun/ui';
import { Link } from 'react-router';
import { useIdentity } from '../../identity/useIdentity';
import styles from '../messages/messages.module.css';
import { useCases } from './cases';
import { useQuestions } from './questions';
import { AppHead } from '../../visual/AppHead';

/** `/app/urad`: the door to the town hall. Public question first. */
export default function OfficeHub() {
  const identity = useIdentity();
  const { questions } = useQuestions();
  const { cases } = useCases();
  const mineCases = cases.filter((c) => c.author === identity.identity && c.status === 'open');
  const member = (identity.info?.memberships ?? []).some(
    (m) => m.role === 'admin' || m.role === 'member',
  );
  const waiting = questions.filter((q) => q.status === 'waiting').length;

  const items = [
    {
      to: 'zeptej-se',
      icon: '❓',
      title: 'Zeptej se radnice',
      note: 'Veřejný dotaz, veřejná odpověď. Tohle je výchozí volba.',
    },
    {
      to: 'dotazy',
      icon: '🔎',
      title: 'Dotazy a odpovědi',
      note: `Hledej, na co se už někdo ptal (${questions.length}).`,
    },
    {
      to: 'pripady',
      icon: '🔒',
      title: 'Moje případy',
      note: `Soukromá věc s odborem (otevřených: ${mineCases.length}).`,
    },
    { to: 'rychlost', icon: '⏱️', title: 'Jak rychle odpovídají', note: 'Přehled podle odborů.' },
    {
      to: 'termin',
      icon: '📅',
      title: 'Termín a stav žádosti',
      note: 'Předvedení: rezervace a připomínka.',
    },
    ...(member
      ? [
          {
            to: 'pracoviste',
            icon: '🗂️',
            title: 'Pracoviště úředníka',
            note: `Fronta dotazů a případů (dotazů bez odpovědi: ${waiting}).`,
          },
          { to: 'tym', icon: '👥', title: 'Tým odboru', note: 'Výměna úředníka.' },
        ]
      : []),
  ];

  return (
    <div className={styles.stack}>
      <AppHead
        motif="gate"
        lead={
          <>Napsat úřadu je jako napsat člověku. Odpoví ti někdo z odboru a uvidíš jeho jméno.</>
        }
      >
        Úřad
      </AppHead>
      <div className={styles.row}>
        <Tag tone="warn">neoficiální demo</Tag>
      </div>
      <ul className={styles.list}>
        {items.map((item) => (
          <li key={item.to}>
            <Link to={item.to} className={styles.link}>
              <span className={styles.linkTitle}>
                <Glyph symbol={item.icon} /> {item.title}
              </span>
              <span className={styles.meta}>{item.note}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
