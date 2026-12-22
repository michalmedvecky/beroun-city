import { Button, Card, Field, Tag } from '@beroun/ui';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useIdentity } from '../../identity/useIdentity';
import { useRecords } from '../../records/useRecords';
import styles from '../messages/messages.module.css';
import { useDepartments } from './api';
import { suggestDepartment, TOPICS, topicFromText } from './topics';
import { AppHead } from '../../visual/AppHead';

export const NEED_VISITOR =
  'Ptát se na úřad můžeš od stupně návštěvník. Teď jsi anonymní, ověř se v části Já a ověření.';

/** Topic, department (suggested by the client), department chosen by hand. Shared by questions and cases. */
export function useDepartmentChoice(text: string) {
  const [search] = useSearchParams();
  const { departments, loaded } = useDepartments();
  const [topic, setTopic] = useState(search.get('tema') ?? 'jine');
  // ?odbor=<institution id> from the city web picks the department (package 14).
  const [chosen, setChosen] = useState(search.get('odbor') ?? '');
  const suggested = useMemo(
    () => suggestDepartment(topic, departments, text),
    [topic, departments, text],
  );
  const department = departments.find((d) => d.id === chosen) ?? suggested;
  const guess = topic === 'jine' ? topicFromText(text) : undefined;
  return {
    departments,
    loaded,
    topic,
    setTopic: (value: string) => {
      setTopic(value);
      setChosen('');
    },
    department,
    setDepartment: setChosen,
    suggestedId: suggested?.id,
    guess,
  };
}

export function DepartmentPicker({ choice }: { choice: ReturnType<typeof useDepartmentChoice> }) {
  return (
    <>
      <label className={styles.label}>
        O čem to je?
        <select
          className={styles.select}
          value={choice.topic}
          onChange={(e) => choice.setTopic(e.target.value)}
          data-testid="topic"
        >
          {TOPICS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      </label>
      <label className={styles.label}>
        Na koho se ptáš?
        <select
          className={styles.select}
          value={choice.department?.id ?? ''}
          onChange={(e) => choice.setDepartment(e.target.value)}
          data-testid="department"
        >
          {choice.departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
              {d.id === choice.suggestedId ? ' (doporučeno)' : ''}
            </option>
          ))}
        </select>
      </label>
      <p className={styles.meta}>
        Odbor ti napovídá tabulka témat v telefonu, žádná umělá inteligence. Můžeš ho změnit.
        {choice.guess ? ` Podle textu to vypadá na téma: ${choice.guess.label}.` : ''}
      </p>
    </>
  );
}

/** `/app/urad/zeptej-se`: the default way to ask the town hall. Public question, public answer. */
export default function Ask() {
  const identity = useIdentity();
  const { create } = useRecords();
  const navigate = useNavigate();
  // Pre-filled from Medvěd when he does not know (package 12): ?dotaz=…&text=…
  const [prefill] = useSearchParams();
  const [title, setTitle] = useState(() => (prefill.get('dotaz') ?? '').slice(0, 200));
  const [text, setText] = useState(() => (prefill.get('text') ?? '').slice(0, 3000));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const choice = useDepartmentChoice(`${title} ${text}`);
  const anonymous = identity.tier === 'anonymous';

  async function submit() {
    if (!choice.department) return;
    setBusy(true);
    setError(null);
    try {
      const item = await create('question', {
        institution: choice.department.id,
        title: title.trim(),
        text: text.trim(),
        topic: choice.topic,
      });
      navigate(`/app/urad/dotaz/${item.hash}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Dotaz se nepovedlo poslat.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.stack}>
      <Link to="/app/urad" className={styles.back}>
        ← Úřad
      </Link>
      <AppHead motif="gate">Zeptej se radnice</AppHead>
      <p className={styles.notice}>
        Dotaz i odpověď jsou <strong>veřejné</strong>: uvidí je každý a najde je přes hledání. Do
        dotazu nepiš nic osobního. Na osobní věc si otevři{' '}
        <Link to={`/app/urad/pripad/novy?tema=${choice.topic}`}>soukromý případ</Link>.
      </p>
      {anonymous ? (
        <p className={styles.notice} role="status" data-testid="blocked">
          {NEED_VISITOR}
        </p>
      ) : null}
      <Card>
        <DepartmentPicker choice={choice} />
        <Field
          label="Nadpis"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={200}
          data-testid="question-title"
        />
        <label className={styles.label}>
          Co chceš vědět?
          <textarea
            className={styles.textarea}
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={3000}
            data-testid="question-text"
          />
        </label>
        {error ? (
          <p className={styles.error} role="alert" data-testid="error">
            {error}
          </p>
        ) : null}
        <div className={styles.row}>
          <Tag>veřejné</Tag>
        </div>
        <Button
          variant="accent"
          block
          disabled={busy || anonymous || !choice.department || !title.trim() || !text.trim()}
          onClick={() => void submit()}
          data-testid="send-question"
        >
          Zeptat se veřejně
        </Button>
      </Card>
    </div>
  );
}
