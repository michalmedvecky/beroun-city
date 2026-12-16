import { useXRayReport } from '@beroun/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ask, fetchStatus, type AnswerResult, type AssistantStatus } from './api';

export interface Turn {
  id: number;
  question: string;
  /** Text so far (streams in), then the final text. */
  text: string;
  result: AnswerResult | null;
  error: string | null;
}

const MODE_WORDS: Record<string, string> = {
  live: 'odpověď AI z veřejných podkladů',
  stored: 'připravená (uložená) odpověď, žádné volání AI',
  unknown: 'Medvěd neví',
  politics: 'k politice se nevyjadřuje',
  invalid: 'neplatný dotaz',
};

/** Medvěd's conversation on one screen: questions, streamed answers, the x-ray report. */
export function useMedved(instance: string, onAnswer?: (result: AnswerResult) => void) {
  const report = useXRayReport();
  const [status, setStatus] = useState<AssistantStatus | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const nextId = useRef(1);
  const answered = useRef(onAnswer);
  useEffect(() => {
    answered.current = onAnswer;
  }, [onAnswer]);

  useEffect(() => {
    let active = true;
    fetchStatus(instance)
      .then((s) => active && setStatus(s))
      .catch(() => active && setStatus(null));
    return () => {
      active = false;
    };
  }, [instance]);

  const send = useCallback(
    async (question: string) => {
      const q = question.trim();
      if (!q || busy) return;
      const id = nextId.current++;
      setBusy(true);
      setTurns((all) => [...all, { id, question: q, text: '', result: null, error: null }]);
      const update = (change: Partial<Turn>) =>
        setTurns((all) => all.map((t) => (t.id === id ? { ...t, ...change } : t)));
      try {
        const result = await ask(q, instance, (event) => {
          if (event.type === 'delta') {
            setTurns((all) =>
              all.map((t) => (t.id === id ? { ...t, text: t.text + event.text } : t)),
            );
          }
        });
        update({ text: result.text, result });
        report({
          action: 'read',
          type: 'Medvěd: odpověď (záznam nevzniká)',
          record: {
            druh: MODE_WORDS[result.mode] ?? result.mode,
            dotaz: q,
            zdroje:
              result.sources.map((s) => `[${s.n}] ${s.title}: ${s.url}`).join(' | ') || 'žádné',
            'odešlo do API': result.sent
              ? {
                  model: result.sent.model,
                  'max. tokenů odpovědi': result.sent.maxOutputTokens,
                  instrukce: result.sent.instructions,
                  vstup: result.sent.input,
                }
              : 'nic, AI se nevolala',
            ...(result.usd !== undefined ? { 'útrata (USD)': result.usd.toFixed(5) } : {}),
            ...(result.storedId ? { 'uložená odpověď': result.storedId } : {}),
          },
          signedBy:
            'nikdo: odpověď není záznam; dotaz podepisuje jen krátký kód relace kvůli limitu',
        });
        answered.current?.(result);
      } catch (e) {
        update({ error: e instanceof Error ? e.message : 'Medvěd teď neodpovídá.' });
      } finally {
        setBusy(false);
      }
    },
    [busy, instance, report],
  );

  return { status, turns, busy, send };
}
