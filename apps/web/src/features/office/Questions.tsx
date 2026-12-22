import { Button, Card, Tag } from '@beroun/ui';
import type { RecordItem } from '@beroun/records';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useIdentity } from '../../identity/useIdentity';
import { recordsClient } from '../../records/client';
import { useRecords } from '../../records/useRecords';
import { useAuthorLabel, useInstitutionNames, usePeople } from '../messages/data';
import { formatTime } from '../messages/ThreadView';
import styles from '../messages/messages.module.css';
import { searchQuestions, STATUS_LABELS, useQuestions, type QuestionView } from './questions';
import { AppHead } from '../../visual/AppHead';

const STATUS_TONE = { waiting: 'warn', forwarded: 'neutral', answered: 'success' } as const;

/** `/app/urad/dotazy`: all public questions, search and status. */
export function QuestionList() {
  const { questions, error } = useQuestions();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<QuestionView['status'] | 'all'>('all');
  const institution = useInstitutionNames(questions.map((q) => q.institution));
  const shown = useMemo(
    () => searchQuestions(questions, query, status),
    [questions, query, status],
  );

  return (
    <div className={styles.stack}>
      <Link to="/app/urad" className={styles.back}>
        ← Úřad
      </Link>
      <AppHead
        motif="gate"
        lead={<>Všechno je veřejné. Než se zeptáš, podívej se, jestli už se někdo neptal.</>}
      >
        Dotazy lidí a odpovědi úřadu
      </AppHead>
      <label className={styles.label}>
        Hledat
        <input
          className={styles.select}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          data-testid="question-search"
        />
      </label>
      <label className={styles.label}>
        Stav
        <select
          className={styles.select}
          value={status}
          onChange={(e) => setStatus(e.target.value as typeof status)}
          data-testid="question-status"
        >
          <option value="all">všechny</option>
          <option value="waiting">{STATUS_LABELS.waiting}</option>
          <option value="forwarded">{STATUS_LABELS.forwarded}</option>
          <option value="answered">{STATUS_LABELS.answered}</option>
        </select>
      </label>
      <Link to="/app/urad/zeptej-se">
        <Button variant="accent">Zeptat se</Button>
      </Link>
      {error ? <p className={styles.error}>{error}</p> : null}
      {shown.length === 0 ? <p className={styles.meta}>Nic tu zatím není.</p> : null}
      <ul className={styles.list} data-testid="questions">
        {shown.map((q) => (
          <li key={q.hash}>
            <Link to={`/app/urad/dotaz/${q.hash}`} className={styles.link}>
              <span className={styles.linkTitle}>{q.title}</span>
              <span className={styles.statusRow}>
                <Tag tone={STATUS_TONE[q.status]}>{STATUS_LABELS[q.status]}</Tag>
                <span className={styles.meta}>
                  {institution(q.institution) ?? ''} · {formatTime(q.at)}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** `/app/urad/dotaz/:hash`: one question with its answers, and the answer form for members of the institution. */
export function QuestionDetail() {
  const { hash = '' } = useParams();
  const identity = useIdentity();
  const { create } = useRecords();
  const { questions } = useQuestions();
  const [fallback, setFallback] = useState<RecordItem | null>(null);
  const found = questions.find((q) => q.hash === hash);

  useEffect(() => {
    if (found) return;
    let active = true;
    recordsClient
      .get(hash)
      .then((res) => active && 'record' in res && setFallback(res))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [hash, found]);

  const question = found;
  const people = useMemo(() => (question ? [question.author] : []), [question]);
  const name = usePeople(people);
  const labelOf = useAuthorLabel(question?.answers ?? [], people);
  const institution = useInstitutionNames([question?.institution]);
  const isMember = !!identity.info?.memberships.some(
    (m) => m.institution === question?.institution && (m.role === 'admin' || m.role === 'member'),
  );
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function answer(kind: 'answer') {
    if (!question) return;
    setBusy(true);
    setError(null);
    try {
      await create(
        'answer',
        { subject: question.hash, text: text.trim(), kind },
        { actingFor: question.institution },
      );
      setText('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Odpověď se nepovedlo poslat.');
    } finally {
      setBusy(false);
    }
  }

  if (!question) {
    return (
      <div className={styles.stack}>
        <Link to="/app/urad/dotazy" className={styles.back}>
          ← Dotazy
        </Link>
        <p className={styles.meta}>
          {fallback ? 'Tenhle dotaz je z jiné instance.' : 'Načítám dotaz…'}
        </p>
      </div>
    );
  }

  return (
    <div className={styles.stack}>
      <Link to="/app/urad/dotazy" className={styles.back}>
        ← Dotazy
      </Link>
      <AppHead motif="gate" testId="question-heading">
        {question.title}
      </AppHead>
      <div className={styles.statusRow}>
        <Tag tone={STATUS_TONE[question.status]} data-testid="question-state">
          {STATUS_LABELS[question.status]}
        </Tag>
        <Tag>veřejné</Tag>
      </div>
      <Card>
        <p className={styles.text}>{question.text}</p>
        <p className={styles.meta}>
          {name(question.author)} se ptá: {institution(question.institution) ?? 'úřadu'} ·{' '}
          {formatTime(question.at)}
        </p>
      </Card>
      <ul className={styles.list} data-testid="answers" aria-label="Odpovědi">
        {question.answers.map((a) => (
          <li key={a.hash} className={styles.answer} data-testid="answer">
            <span className={styles.who}>
              {labelOf(a)} · {formatTime(a.at)}
              {a.kind === 'forwarded' ? ' · předání' : a.kind === 'note' ? ' · poznámka' : ''}
            </span>
            <p className={styles.text}>{a.text}</p>
          </li>
        ))}
      </ul>
      {isMember ? (
        <Card title="Odpovědět za úřad">
          <p className={styles.meta}>
            Odpověď bude veřejná, podepsaná tebou a podepsaná jako odpověď instituce:{' '}
            {institution(question.institution)}.
          </p>
          <label className={styles.label}>
            Odpověď
            <textarea
              className={styles.textarea}
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={4000}
              data-testid="answer-text"
            />
          </label>
          {error ? (
            <p className={styles.error} role="alert" data-testid="error">
              {error}
            </p>
          ) : null}
          <Button
            variant="accent"
            block
            disabled={busy || !text.trim()}
            onClick={() => void answer('answer')}
            data-testid="send-answer"
          >
            Odpovědět veřejně
          </Button>
        </Card>
      ) : null}
    </div>
  );
}
