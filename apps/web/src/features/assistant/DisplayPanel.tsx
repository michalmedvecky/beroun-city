import { Button } from '@beroun/ui';
import { useCallback } from 'react';
import { useDemoState } from '../../demo/DemoState';
import { AnswerView } from './AnswerView';
import type { AnswerResult } from './api';
import styles from './assistant.module.css';
import { useMedved } from './useMedved';
import { canSpeak, speak, useListening } from './voice';

/**
 * Medvěd on the display (projector, shop window): ask aloud, hear the answer.
 * Package 14 builds the display; this panel is ready to be placed there.
 */
export function MedvedDisplayPanel() {
  const { instance } = useDemoState();
  const onAnswer = useCallback((result: AnswerResult) => {
    if (result.text) speak(result.text);
  }, []);
  const { turns, busy, send } = useMedved(instance, onAnswer);
  const listening = useListening((text) => void send(text));
  const last = turns.at(-1);
  return (
    <section className={styles.display} aria-label="Medvěd na displeji">
      <div className={styles.row}>
        {listening.available ? (
          <Button variant="accent" onClick={listening.start} disabled={busy || listening.listening}>
            {listening.listening ? 'Poslouchám…' : '🎤 Zeptej se Medvěda nahlas'}
          </Button>
        ) : (
          <span className={styles.meta}>
            Mluvený dotaz tady nejde, ptej se v aplikaci: /app/medved
          </span>
        )}
        {!canSpeak() ? <span className={styles.meta}>Odpověď jen textem.</span> : null}
      </div>
      {listening.problem ? <p role="status">{listening.problem}</p> : null}
      {last ? <AnswerView turn={last} onAsk={(q) => void send(q)} compact /> : null}
    </section>
  );
}
