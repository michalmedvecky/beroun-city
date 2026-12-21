import { Button, Card, Icon, Switch, Tag } from '@beroun/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useDemoState } from '../../demo/DemoState';
import { AnswerView } from './AnswerView';
import type { AnswerResult } from './api';
import styles from './assistant.module.css';
import { useMedved } from './useMedved';
import { canSpeak, speak, stopSpeaking, useListening } from './voice';

/**
 * `/app/medved`: Medvěd, the assistant. Text and voice. `?q=` asks right away
 * (the entry from the city website and the guide, see README).
 */
export default function AssistantScreen() {
  const { instance } = useDemoState();
  const [search, setSearch] = useSearchParams();
  const [aloud, setAloud] = useState(false);
  const aloudRef = useRef(aloud);
  useEffect(() => {
    aloudRef.current = aloud;
    if (!aloud) stopSpeaking();
  }, [aloud]);
  const onAnswer = useCallback((result: AnswerResult) => {
    if (aloudRef.current && result.text) speak(result.text);
  }, []);
  const { status, turns, busy, send } = useMedved(instance, onAnswer);
  const [text, setText] = useState('');
  const listening = useListening((spoken) => {
    setText(spoken);
    void send(spoken);
  });
  const max = status?.limits.maxQuestionChars ?? 300;

  // Entry from other surfaces: /app/medved?q=…
  const asked = useRef<string | null>(null);
  useEffect(() => {
    const q = search.get('q');
    if (q && asked.current !== q) {
      asked.current = q;
      void send(q.slice(0, max));
      const next = new URLSearchParams(search);
      next.delete('q');
      setSearch(next, { replace: true });
    }
  }, [search, setSearch, send, max]);

  const end = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    end.current?.scrollIntoView?.({ block: 'nearest' });
  }, [turns.length]);

  function submit() {
    const q = text.trim();
    if (!q) return;
    setText('');
    void send(q);
  }

  return (
    <div className={styles.stack}>
      <header className={styles.hello}>
        <span className={styles.mark} aria-hidden="true">
          <Icon name="bear" />
        </span>
        <h1 className={styles.title}>Medvěd</h1>
      </header>
      <p className={styles.lead}>
        Ptej se na město. Odpovídám jen z veřejných podkladů a vždycky řeknu odkud. Když nevím,
        pošlu tě na radnici.
      </p>
      <div className={styles.row} data-testid="medved-status">
        {status === null ? (
          <Tag>zjišťuju stav…</Tag>
        ) : status.live ? (
          <>
            <Tag tone="success">spojený s AI</Tag>
            <span className={styles.meta}>
              Dnes mám ještě {Math.round(status.budgetShare * 100)} % sil.
            </span>
          </>
        ) : (
          <>
            <Tag tone="warn">jen připravené odpovědi</Tag>
            <span className={styles.meta}>
              AI teď není zapojená, odpovídám z uložených odpovědí.
            </span>
          </>
        )}
      </div>

      {turns.length === 0 && status ? (
        <Card title="Zkus třeba">
          <div className={styles.chips}>
            {status.stored.slice(0, 6).map((s) => (
              <button
                key={s.id}
                type="button"
                className={styles.chip}
                onClick={() => void send(s.question)}
              >
                {s.question}
              </button>
            ))}
          </div>
        </Card>
      ) : null}

      <div className={styles.thread} data-testid="medved-thread">
        {turns.map((turn) => (
          <AnswerView key={turn.id} turn={turn} onAsk={(q) => void send(q)} />
        ))}
        <div ref={end} />
      </div>

      <form
        className={styles.composer}
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <label className={styles.label} htmlFor="medved-question">
          Tvoje otázka
        </label>
        <textarea
          id="medved-question"
          className={styles.textarea}
          value={text}
          rows={2}
          maxLength={max}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              submit();
            }
          }}
          placeholder="Třeba: Jak se dostanu vlakem na Karlštejn?"
          data-testid="medved-input"
        />
        <div className={styles.row}>
          <Button
            type="submit"
            variant="accent"
            disabled={busy || !text.trim()}
            data-testid="medved-send"
          >
            Zeptat se
          </Button>
          {listening.available ? (
            <Button
              variant="outline"
              onClick={listening.listening ? listening.stop : listening.start}
              disabled={busy}
              aria-pressed={listening.listening}
            >
              {listening.listening ? '⏹ Poslouchám…' : '🎤 Říct nahlas'}
            </Button>
          ) : null}
          <span className={styles.meta}>
            {text.length}/{max}
          </span>
        </div>
        {!listening.available ? (
          <p className={styles.meta}>Tenhle prohlížeč mluvený dotaz neumí, napiš otázku.</p>
        ) : null}
        {listening.problem ? (
          <p className={styles.meta} role="status">
            {listening.problem}
          </p>
        ) : null}
        {canSpeak() ? (
          <Switch label="Odpovídat nahlas" checked={aloud} onChange={setAloud} />
        ) : null}
        <p className={styles.meta}>
          Do AI jde jen tvoje otázka a výňatky z veřejných podkladů. Kdo se ptá, se neposílá. Co
          přesně odešlo, ukáže rentgen.
        </p>
      </form>
    </div>
  );
}
