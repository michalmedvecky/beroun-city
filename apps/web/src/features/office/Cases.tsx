import { Button, Card, Field, Tag } from '@beroun/ui';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useIdentity } from '../../identity/useIdentity';
import { useRecords } from '../../records/useRecords';
import {
  useAuthorLabel,
  useEnvelopes,
  useInstitutionNames,
  useMessagesConfig,
  usePeople,
} from '../messages/data';
import { lifetimeWords } from '../messages/payload';
import { ThreadView, formatTime } from '../messages/ThreadView';
import { useMessaging } from '../messages/useMessaging';
import styles from '../messages/messages.module.css';
import { DepartmentPicker, NEED_VISITOR, useDepartmentChoice } from './Ask';
import { belongsToCase, useCases, type CaseView } from './cases';
import { AppHead } from '../../visual/AppHead';

export function CaseStatus({ status }: { status: CaseView['status'] }) {
  return (
    <Tag tone={status === 'open' ? 'warn' : 'success'}>
      {status === 'open' ? 'otevřeno' : 'uzavřeno'}
    </Tag>
  );
}

/** `/app/urad/pripady`: my cases (the ones I opened). */
export function MyCases() {
  const identity = useIdentity();
  const { cases, loaded } = useCases();
  const mine = cases.filter((c) => c.author === identity.identity);
  const institution = useInstitutionNames(mine.map((c) => c.institution));
  return (
    <div className={styles.stack}>
      <Link to="/app/urad" className={styles.back}>
        ← Úřad
      </Link>
      <AppHead
        motif="gate"
        lead={
          <>
            Soukromá konverzace s odborem. Vidíš ji ty a úředníci odboru. Uzavřený případ zmizí za
            30 dní.
          </>
        }
      >
        Moje případy
      </AppHead>
      <Link to="/app/urad/pripad/novy">
        <Button variant="accent" data-testid="new-case">
          Otevřít případ
        </Button>
      </Link>
      {loaded && mine.length === 0 ? (
        <p className={styles.meta}>Žádný případ zatím nemáš.</p>
      ) : null}
      <ul className={styles.list} data-testid="my-cases">
        {mine.map((c) => (
          <li key={c.id}>
            <Link to={`/app/urad/pripad/${c.id}`} className={styles.link}>
              <span className={styles.linkTitle}>{c.topic}</span>
              <span className={styles.statusRow}>
                <CaseStatus status={c.status} />
                <span className={styles.meta}>{institution(c.institution) ?? ''}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** `/app/urad/pripad/novy`: a private case with a department. */
export function NewCase() {
  const identity = useIdentity();
  const { create } = useRecords();
  const { send } = useMessaging();
  const navigate = useNavigate();
  const [topicText, setTopicText] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const choice = useDepartmentChoice(`${topicText} ${text}`);
  const anonymous = identity.tier === 'anonymous';

  async function submit() {
    if (!choice.department) return;
    setBusy(true);
    setError(null);
    try {
      const institution = choice.department.id;
      const opened = await create(
        'case',
        { institution, topic: topicText.trim(), status: 'open' },
        { visibility: 'private', audience: [institution] },
      );
      await send(
        { id: `case:${opened.hash}`, others: [institution] },
        { v: 1, t: 'text', text: text.trim() },
      );
      navigate(`/app/urad/pripad/${opened.hash}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Případ se nepovedlo otevřít.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.stack}>
      <Link to="/app/urad/pripady" className={styles.back}>
        ← Moje případy
      </Link>
      <AppHead motif="gate">Nový případ</AppHead>
      <p className={styles.notice}>
        Případ je <strong>soukromý</strong>: uvidíš ho ty a úředníci vybraného odboru. Na věc, která
        zajímá víc lidí, se radši <Link to="/app/urad/zeptej-se">zeptej veřejně</Link>.
      </p>
      {anonymous ? (
        <p className={styles.notice} role="status" data-testid="blocked">
          {NEED_VISITOR}
        </p>
      ) : null}
      <Card>
        <DepartmentPicker choice={choice} />
        <Field
          label="Čeho se to týká"
          value={topicText}
          onChange={(e) => setTopicText(e.target.value)}
          maxLength={200}
          data-testid="case-topic"
        />
        <label className={styles.label}>
          Popiš to
          <textarea
            className={styles.textarea}
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={4000}
            data-testid="case-text"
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
          disabled={busy || anonymous || !choice.department || !topicText.trim() || !text.trim()}
          onClick={() => void submit()}
          data-testid="open-case"
        >
          Otevřít případ
        </Button>
      </Card>
    </div>
  );
}

interface Member {
  identity: string;
  role: string;
  nickname: string | null;
  title?: string;
}

/** `/app/urad/pripad/:id`: the conversation of a case, for the citizen and for the clerks. */
export function CaseDetail() {
  const { id = '' } = useParams();
  const identity = useIdentity();
  const config = useMessagesConfig();
  const { create } = useRecords();
  const { send } = useMessaging();
  const { cases, loaded: casesLoaded } = useCases();
  const kase = cases.find((c) => c.id === id);

  const predicate = useMemo(
    () => (kase ? (m: Parameters<typeof belongsToCase>[0]) => belongsToCase(m, kase) : undefined),
    // Only the facts that decide membership, not the whole (changing) view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [kase?.id, kase?.author, kase?.institution],
  );
  const { messages, loaded } = useEnvelopes({ predicate: predicate ?? (() => false) });
  const people = useMemo(
    () => (kase ? [kase.author, ...(kase.assignee ? [kase.assignee] : [])] : []),
    [kase],
  );
  const name = usePeople(people);
  const labelOf = useAuthorLabel(messages, people);
  const institution = useInstitutionNames([kase?.institution]);

  const isAuthor = !!kase && kase.author === identity.identity;
  const isOfficial =
    !!kase &&
    !isAuthor &&
    !!identity.info?.memberships.some(
      (m) => m.institution === kase.institution && (m.role === 'admin' || m.role === 'member'),
    );

  const [members, setMembers] = useState<Member[]>([]);
  const [colleague, setColleague] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const institutionId = kase?.institution;
  useEffect(() => {
    if (!institutionId || !isOfficial) return;
    let active = true;
    void fetch(`/api/identity/institutions/${encodeURIComponent(institutionId)}`, {
      credentials: 'same-origin',
    })
      .then((res) => (res.ok ? (res.json() as Promise<{ members: Member[] }>) : null))
      .then((body) => active && body && setMembers(body.members))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [institutionId, isOfficial]);
  const memberNames = usePeople(members.map((m) => m.identity));

  const ref = useMemo(
    () =>
      kase
        ? isAuthor
          ? { id: `case:${kase.id}`, others: [kase.institution] }
          : { id: `case:${kase.id}`, others: [kase.author], actingFor: kase.institution }
        : null,
    [kase, isAuthor],
  );

  const change = useCallback(
    async (
      patch: { status?: 'open' | 'closed'; assignee?: string },
      note: string,
      kind: 'handoff' | 'assigned' | 'closed' | 'reopened',
    ) => {
      if (!kase || !ref) return;
      setBusy(true);
      setError(null);
      try {
        await create(
          'case',
          {
            institution: kase.institution,
            topic: kase.topic,
            status: patch.status ?? kase.status,
            case: kase.id,
            ...(patch.assignee
              ? { assignee: patch.assignee }
              : kase.assignee
                ? { assignee: kase.assignee }
                : {}),
          },
          {
            visibility: 'private',
            audience: isAuthor ? [kase.institution] : [kase.author],
            ...(isAuthor ? {} : { actingFor: kase.institution }),
          },
        );
        await send(ref, { v: 1, t: 'system', kind, text: note });
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Změnu se nepovedlo uložit.');
      } finally {
        setBusy(false);
      }
    },
    [kase, ref, create, send, isAuthor],
  );

  if (!kase || !ref) {
    return (
      <div className={styles.stack}>
        <Link to="/app/urad/pripady" className={styles.back}>
          ← Moje případy
        </Link>
        <p className={styles.meta} data-testid="case-missing">
          {casesLoaded
            ? 'Tenhle případ tu není, nebo ho už nevidíš (třeba po změně v týmu odboru, nebo zmizel po uzavření).'
            : 'Načítám případ…'}
        </p>
      </div>
    );
  }

  const assigneeLabel = kase.assignee
    ? `${name(kase.assignee)}${institution(kase.institution) ? `, ${institution(kase.institution)}` : ''}`
    : null;
  const closed = kase.status === 'closed';

  return (
    <div className={styles.stack}>
      <Link to={isOfficial ? '/app/urad/pracoviste' : '/app/urad/pripady'} className={styles.back}>
        ← {isOfficial ? 'Pracoviště' : 'Moje případy'}
      </Link>
      <AppHead motif="gate" testId="case-heading">
        {kase.topic}
      </AppHead>
      <div className={styles.statusRow}>
        <CaseStatus status={kase.status} />
        <Tag>soukromé</Tag>
        <Tag tone="warn">nešifrováno (demo)</Tag>
      </div>
      <p className={styles.meta} data-testid="case-assignee">
        {institution(kase.institution) ?? 'Odbor'} · Vyřizuje:{' '}
        {assigneeLabel ?? 'zatím nikdo, ozve se někdo z odboru'}
        {isOfficial ? ` · Občan: ${name(kase.author)}` : ''}
      </p>
      {closed && kase.goneAt ? (
        <p className={styles.notice} data-testid="case-closed-note">
          Případ je uzavřený. Zmizí {formatTime(kase.goneAt)}, 30 dní po uzavření.
        </p>
      ) : null}
      {error ? (
        <p className={styles.error} role="alert" data-testid="error">
          {error}
        </p>
      ) : null}
      <ThreadView
        messages={messages}
        loaded={loaded}
        me={identity.identity}
        labelOf={labelOf}
        onSend={(text) => send(ref, { v: 1, t: 'text', text }).then(() => undefined)}
        blocked={
          identity.tier === 'anonymous'
            ? NEED_VISITOR
            : closed
              ? 'Případ je uzavřený. Chceš-li psát dál, otevři ho znovu.'
              : null
        }
        note={`Zprávy mizí po ${lifetimeWords(config.expirySeconds)}. V demu je server nešifruje, viz rentgen.`}
        extra={
          <Card title="Co s případem">
            <div className={styles.row}>
              {isOfficial && !closed && kase.assignee !== identity.identity ? (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  data-testid="take-case"
                  onClick={() =>
                    void change(
                      { assignee: identity.identity ?? undefined },
                      `${identity.nickname ?? 'Úředník'} si případ převzal.`,
                      'assigned',
                    )
                  }
                >
                  Vzít si případ
                </Button>
              ) : null}
              {!closed ? (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  data-testid="close-case"
                  onClick={() => void change({ status: 'closed' }, 'Případ je uzavřený.', 'closed')}
                >
                  Uzavřít případ
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  data-testid="reopen-case"
                  onClick={() =>
                    void change({ status: 'open' }, 'Případ je znovu otevřený.', 'reopened')
                  }
                >
                  Otevřít znovu
                </Button>
              )}
            </div>
            {isOfficial && !closed ? (
              <>
                <label className={styles.label}>
                  Předat kolegovi
                  <select
                    className={styles.select}
                    value={colleague}
                    onChange={(e) => setColleague(e.target.value)}
                    data-testid="handoff-select"
                  >
                    <option value="">vyber kolegu</option>
                    {members
                      .filter((m) => m.identity !== identity.identity && m.role !== 'readonly')
                      .map((m) => (
                        <option key={m.identity} value={m.identity}>
                          {m.nickname ?? memberNames(m.identity)}
                          {m.title ? `, ${m.title}` : ''}
                        </option>
                      ))}
                  </select>
                </label>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy || !colleague}
                  data-testid="handoff"
                  onClick={() =>
                    void change(
                      { assignee: colleague },
                      `Případ převzal kolega: ${memberNames(colleague)}.`,
                      'handoff',
                    )
                  }
                >
                  Předat
                </Button>
              </>
            ) : null}
          </Card>
        }
      />
    </div>
  );
}
