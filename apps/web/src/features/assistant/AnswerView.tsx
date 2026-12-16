import { Button, Tag } from '@beroun/ui';
import { Link } from 'react-router';
import { townHallHref, type AnswerSource } from './api';
import styles from './assistant.module.css';
import type { Turn } from './useMedved';
import { canSpeak, speak } from './voice';

function SourceLink({ source }: { source: AnswerSource }) {
  const internal = source.url.startsWith('/');
  return (
    <li>
      <span className={styles.num}>[{source.n}]</span>{' '}
      {internal ? (
        <Link to={source.url}>{source.title}</Link>
      ) : (
        <a href={source.url} target="_blank" rel="noreferrer noopener">
          {source.title}
        </a>
      )}
      <span className={styles.meta}> · {source.sourceName}</span>
    </li>
  );
}

const MODE_TAG: Record<string, { text: string; tone: 'accent' | 'warn' | 'neutral' | 'success' }> =
  {
    live: { text: 'AI z veřejných podkladů', tone: 'success' },
    stored: { text: 'připravená odpověď', tone: 'warn' },
    unknown: { text: 'nevím', tone: 'neutral' },
    politics: { text: 'bez politiky', tone: 'neutral' },
    invalid: { text: 'zkus to jinak', tone: 'neutral' },
  };

export function AnswerView({
  turn,
  onAsk,
  compact = false,
}: {
  turn: Turn;
  onAsk: (question: string) => void;
  compact?: boolean;
}) {
  const result = turn.result;
  const tag = result ? MODE_TAG[result.mode] : null;
  return (
    <div className={styles.turn}>
      <p className={styles.question}>
        <span className={styles.srOnly}>Ty: </span>
        {turn.question}
      </p>
      <div
        className={styles.answer}
        data-testid="medved-answer"
        data-mode={result?.mode ?? 'pending'}
        aria-live="polite"
        aria-busy={!result && !turn.error}
      >
        <span className={styles.srOnly}>Medvěd: </span>
        {turn.error ? (
          <p role="alert">{turn.error}</p>
        ) : (
          <p className={styles.answerText}>{turn.text || (result ? '' : 'Hledám v podkladech…')}</p>
        )}
        {result && tag ? (
          <div className={styles.row}>
            <Tag tone={tag.tone}>{tag.text}</Tag>
            {result.mode === 'stored' ? (
              <span className={styles.meta}>Uložená odpověď, ne živá AI. Viz rentgen.</span>
            ) : null}
          </div>
        ) : null}
        {result?.sources.length ? (
          <div>
            <p className={styles.small}>Zdroje:</p>
            <ul className={styles.sources} data-testid="medved-sources">
              {result.sources.map((s) => (
                <SourceLink key={`${s.n}-${s.url}`} source={s} />
              ))}
            </ul>
          </div>
        ) : null}
        {result?.related.length ? (
          <div>
            <p className={styles.small}>Možná se hodí, ale nečetl jsem to za tebe:</p>
            <ul className={styles.sources}>
              {result.related.map((s) => (
                <SourceLink key={`r-${s.n}-${s.url}`} source={s} />
              ))}
            </ul>
          </div>
        ) : null}
        {result && result.handoff && result.mode === 'unknown' ? (
          <Link
            className={styles.handoff}
            to={townHallHref(result.handoff)}
            data-testid="medved-handoff"
          >
            🏛️ Zeptej se radnice, odpoví člověk
          </Link>
        ) : null}
        {result && !compact && canSpeak() && result.text ? (
          <Button size="sm" variant="ghost" onClick={() => speak(result.text)}>
            🔊 Přečíst nahlas
          </Button>
        ) : null}
        {result?.suggestions.length && !compact ? (
          <div>
            <p className={styles.small}>Na tohle mám připravené odpovědi:</p>
            <div className={styles.chips}>
              {result.suggestions.slice(0, 8).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={styles.chip}
                  onClick={() => onAsk(s.question)}
                >
                  {s.question}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
