import { Button, Card, Tag, useXRayScreen } from '@beroun/ui';
import { Link } from 'react-router';
import { useIdentity } from '../../identity/useIdentity';
import { FEATURES } from '../registry';
import { useDeviceSetting, useStreet } from './storage';
import styles from './Today.module.css';
import { welcomeXRay } from './xray';

interface Step {
  id: string;
  title: string;
  text: string;
  /** Where the step leads; the first feature found wins, otherwise the app home. */
  features: readonly string[];
  fallbackText: string;
  auto?: boolean;
}

const STEPS: readonly Step[] = [
  {
    id: 'verify',
    title: 'Ověř se',
    text: 'Bez ověření jsi host. S ověřením můžeš hlasovat, platit poplatky a zapojit se naplno.',
    features: ['identity'],
    fallbackText: '',
  },
  {
    id: 'street',
    title: 'Nastav svoji ulici',
    text: 'Podle ní ti ráno ukážeme svoz, uzavírky a co se děje u tebe.',
    features: ['today'],
    fallbackText: '',
  },
  {
    id: 'doctor',
    title: 'Najdi lékaře a školu',
    text: 'Praktičtí lékaři, školky a školy v okolí.',
    features: [],
    fallbackText: 'Tohle zatím v demu není. Najdeš to na rozcestí, až přibude.',
  },
  {
    id: 'club',
    title: 'Přidej se ke spolku',
    text: 'Fotbal, zahrádkáři, knihovna. Nejrychlejší cesta, jak někoho poznat.',
    features: ['clubs'],
    fallbackText: 'Spolky zatím chybí, najdeš je na rozcestí, až přibudou.',
  },
  {
    id: 'neighbors',
    title: 'Pozdrav sousedy',
    text: 'Napiš první příspěvek nebo se podívej, co sousedé půjčují a nabízejí.',
    features: ['feed', 'posts', 'market'],
    fallbackText: 'Sousedé a dění zatím chybí, najdeš je na rozcestí, až přibudou.',
  },
];

function pathOf(ids: readonly string[]): string | null {
  for (const id of ids) {
    const feature = FEATURES.find((f) => f.id === id);
    if (feature) return `/app/${feature.path}`;
  }
  return null;
}

/** `/app/vitej`: a short series of steps for people who have just moved in. */
export default function WelcomeScreen() {
  useXRayScreen(welcomeXRay);
  const { tier } = useIdentity();
  const [street] = useStreet();
  const [done, setDone] = useDeviceSetting<string[]>('welcomeDone', []);

  const isDone = (step: Step) =>
    done.includes(step.id) ||
    (step.id === 'verify' && tier !== 'anonymous') ||
    (step.id === 'street' && street !== null);

  const finished = STEPS.filter(isDone).length;

  return (
    <div className={styles.stack}>
      <h1 className={styles.title}>Vítej v Berouně</h1>
      <p className={styles.muted}>
        Pět kroků, ať tu nejsi sám. Hotovo máš {finished} z {STEPS.length}.
      </p>
      <Card>
        <ol className={styles.steps}>
          {STEPS.map((step, index) => {
            const complete = isDone(step);
            const path = step.id === 'street' ? '/app/dnes' : pathOf(step.features);
            return (
              <li
                key={step.id}
                className={`${styles.step} ${complete ? styles.stepDone : ''}`}
                data-testid={`welcome-step-${step.id}`}
              >
                <span className={styles.stepNumber} aria-hidden="true">
                  {complete ? '✓' : index + 1}
                </span>
                <div className={styles.stack}>
                  <strong>
                    {step.title} {complete ? <Tag tone="success">hotovo</Tag> : null}
                  </strong>
                  <span className={styles.muted}>
                    {path || !step.fallbackText ? step.text : `${step.text} ${step.fallbackText}`}
                  </span>
                  <div className={styles.row}>
                    <Link to={path ?? '/app'} className={styles.link}>
                      {path ? 'Otevřít' : 'Na rozcestí'}
                    </Link>
                    {!complete ? (
                      <Button size="sm" variant="ghost" onClick={() => setDone([...done, step.id])}>
                        Odškrtnout
                      </Button>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </Card>
    </div>
  );
}
