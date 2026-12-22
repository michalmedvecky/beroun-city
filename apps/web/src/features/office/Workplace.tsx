import { Button, Card, Tag, useToast } from '@beroun/ui';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ALL_ROLES, OWN_ROLE } from '../../demo/roles';
import { characterIdentity } from '../../identity/data';
import { useIdentity } from '../../identity/useIdentity';
import { useRecords } from '../../records/useRecords';
import { useInstitutionNames, usePeople } from '../messages/data';
import { formatTime } from '../messages/ThreadView';
import styles from '../messages/messages.module.css';
import { officeApi, useDepartments } from './api';
import { CaseStatus } from './Cases';
import { useCases } from './cases';
import { STATUS_LABELS, useQuestions } from './questions';
import { AppHead } from '../../visual/AppHead';

/** Institutions where I can answer: I am an admin or a member. */
function useMyInstitutions() {
  const identity = useIdentity();
  return useMemo(
    () =>
      (identity.info?.memberships ?? [])
        .filter((m) => m.role === 'admin' || m.role === 'member')
        .map((m) => m.institution),
    [identity.info],
  );
}

/** `/app/urad/pracoviste`: the queue of a member of an institution. */
export function Workplace() {
  const identity = useIdentity();
  const refresh = identity.refresh;
  const mine = useMyInstitutions();
  const [selected, setSelected] = useState('');
  const institution = useInstitutionNames(mine);
  const { questions } = useQuestions();
  const { cases, loaded } = useCases();
  const [filter, setFilter] = useState<'all' | 'mine' | 'free'>('all');

  // The membership may have changed since the app was opened.
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const current = mine.includes(selected) ? selected : (mine[0] ?? '');
  const waiting = questions.filter((q) => q.institution === current && q.status !== 'answered');
  const open = cases.filter(
    (c) =>
      c.institution === current &&
      c.status === 'open' &&
      (filter === 'all' ||
        (filter === 'mine' ? c.assignee === identity.identity : c.assignee === null)),
  );
  const closed = cases.filter((c) => c.institution === current && c.status === 'closed');
  const citizens = useMemo(() => cases.map((c) => c.author), [cases]);
  const name = usePeople(citizens);
  const assignees = useMemo(() => cases.flatMap((c) => (c.assignee ? [c.assignee] : [])), [cases]);
  const assigneeName = usePeople(assignees);

  if (mine.length === 0) {
    return (
      <div className={styles.stack}>
        <Link to="/app/urad" className={styles.back}>
          ← Úřad
        </Link>
        <AppHead motif="gate">Pracoviště úředníka</AppHead>
        <p className={styles.notice} data-testid="not-member">
          Nejsi členem žádného odboru, takže tu nemáš co vyřizovat. Pro vyzkoušení se v přepínači
          rolí přepni na Úřednici. Jestli jsi právě přišel o členství, dostanou nové zprávy
          kolegové.
        </p>
      </div>
    );
  }

  return (
    <div className={styles.stack}>
      <Link to="/app/urad" className={styles.back}>
        ← Úřad
      </Link>
      <AppHead motif="gate">Pracoviště úředníka</AppHead>
      {mine.length > 1 ? (
        <label className={styles.label}>
          Odbor
          <select
            className={styles.select}
            value={current}
            onChange={(e) => setSelected(e.target.value)}
          >
            {mine.map((id) => (
              <option key={id} value={id}>
                {institution(id) ?? id}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <p className={styles.lead} data-testid="workplace-org">
        {institution(current) ?? 'Odbor'}: {identity.nickname ?? 'ty'}
      </p>
      <p className={styles.notice}>
        Občan u tvých odpovědí uvidí „{identity.nickname ?? 'Jméno'},{' '}
        {institution(current) ?? 'Odbor'}“.
      </p>
      <Link to="/app/urad/tym">Tým odboru a výměna úředníka</Link>

      <Card title={`Veřejné dotazy bez odpovědi (${waiting.length})`}>
        {waiting.length === 0 ? <p className={styles.meta}>Nic nečeká.</p> : null}
        <ul className={styles.list} data-testid="waiting-questions">
          {waiting.map((q) => (
            <li key={q.hash}>
              <Link to={`/app/urad/dotaz/${q.hash}`} className={styles.link}>
                <span className={styles.linkTitle}>{q.title}</span>
                <span className={styles.meta}>
                  {STATUS_LABELS[q.status]} · {formatTime(q.at)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>

      <Card title={`Soukromé případy (${open.length} otevřených)`}>
        <label className={styles.label}>
          Ukázat
          <select
            className={styles.select}
            value={filter}
            onChange={(e) => setFilter(e.target.value as typeof filter)}
            data-testid="case-filter"
          >
            <option value="all">všechny</option>
            <option value="mine">moje</option>
            <option value="free">nepřiřazené</option>
          </select>
        </label>
        {loaded && open.length === 0 ? <p className={styles.meta}>Žádný otevřený případ.</p> : null}
        <ul className={styles.list} data-testid="queue-cases">
          {open.map((c) => (
            <li key={c.id}>
              <Link to={`/app/urad/pripad/${c.id}`} className={styles.link}>
                <span className={styles.linkTitle}>{c.topic}</span>
                <span className={styles.statusRow}>
                  <CaseStatus status={c.status} />
                  <span className={styles.meta}>
                    {name(c.author)} ·{' '}
                    {c.assignee ? `vyřizuje ${assigneeName(c.assignee)}` : 'nepřiřazeno'}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {closed.length ? (
          <p className={styles.meta}>Uzavřených (zmizí 30 dní po uzavření): {closed.length}</p>
        ) : null}
      </Card>
    </div>
  );
}

interface Member {
  identity: string;
  role: 'admin' | 'member' | 'readonly';
  nickname: string | null;
  title?: string;
}

const ROLE_LABELS = { admin: 'správce', member: 'člen', readonly: 'jen čtení' } as const;

/** `/app/urad/tym`: the team of a department; the admin swaps a clerk. */
export function Team() {
  const identity = useIdentity();
  const { create } = useRecords();
  const toast = useToast();
  const { departments } = useDepartments();
  const [selected, setSelected] = useState('');
  const current = departments.find((d) => d.id === selected)?.id ?? departments[0]?.id ?? '';
  const [members, setMembers] = useState<Member[]>([]);
  const [tick, setTick] = useState(0);
  const [sim, setSim] = useState('tourist');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const refresh = identity.refresh;

  useEffect(() => {
    if (!current) return;
    let active = true;
    void fetch(`/api/identity/institutions/${encodeURIComponent(current)}`, {
      credentials: 'same-origin',
    })
      .then((res) => (res.ok ? (res.json() as Promise<{ members: Member[] }>) : null))
      .then((body) => active && body && setMembers(body.members))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [current, tick]);

  const me = members.find((m) => m.identity === identity.identity);
  const isAdmin = me?.role === 'admin';
  const instanceOf = identity.instance;

  const run = useCallback(
    async (action: () => Promise<void>) => {
      setBusy(true);
      setError(null);
      try {
        await action();
        setTick((n) => n + 1);
        await refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Změna se nepovedla.');
      } finally {
        setBusy(false);
      }
    },
    [refresh],
  );

  const setMember = (member: string, role: Member['role'] | 'removed', title?: string) =>
    create(
      'membership',
      { institution: current, member, role, ...(title ? { title } : {}) },
      { actingFor: current, instance: instanceOf },
    );

  return (
    <div className={styles.stack}>
      <Link to="/app/urad/pracoviste" className={styles.back}>
        ← Pracoviště
      </Link>
      <AppHead motif="gate">Tým odboru</AppHead>
      <label className={styles.label}>
        Odbor
        <select
          className={styles.select}
          value={current}
          onChange={(e) => setSelected(e.target.value)}
          data-testid="team-department"
        >
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </label>
      <p className={styles.meta} data-testid="team-role">
        Moje role: <strong>{me ? ROLE_LABELS[me.role] : 'nejsem člen'}</strong>
      </p>
      <ul className={styles.list} data-testid="team-members">
        {members.map((m) => (
          <li key={m.identity} className={styles.check} data-identity={m.identity}>
            <span style={{ flex: 1 }}>
              <strong>{m.nickname ?? m.identity.slice(0, 14)}</strong>{' '}
              <span className={styles.meta}>
                {ROLE_LABELS[m.role]}
                {m.title ? `, ${m.title}` : ''}
              </span>
            </span>
            {isAdmin && m.identity !== identity.identity ? (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                aria-label={`Odebrat: ${m.nickname ?? 'člen'}`}
                onClick={() =>
                  void run(async () => {
                    await setMember(m.identity, 'removed');
                    toast.show(`Odebráno: ${m.nickname ?? 'člen'}. Nové zprávy už neuvidí.`);
                  })
                }
              >
                Odebrat
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
      {isAdmin ? (
        <Card title="Přidat nového úředníka">
          <p className={styles.meta}>
            Nový člen uvidí rozdělané případy i nové zprávy. Odebraný nové zprávy neuvidí.
          </p>
          <label className={styles.label}>
            Pro předvedení: přidat postavu
            <select
              className={styles.select}
              value={sim}
              onChange={(e) => setSim(e.target.value)}
              data-testid="team-sim"
            >
              {ALL_ROLES.filter((r) => r.id !== OWN_ROLE.id && r.id !== identity.roleId).map(
                (r) => (
                  <option key={r.id} value={r.id}>
                    {r.nickname ?? r.label}
                  </option>
                ),
              )}
            </select>
          </label>
          <Button
            variant="accent"
            disabled={busy}
            data-testid="team-add"
            onClick={() =>
              void run(async () => {
                const persona = await characterIdentity(sim);
                await setMember(persona.identity, 'member', 'nový úředník');
                toast.show('Přidáno.');
              })
            }
          >
            Přidat do týmu
          </Button>
          <p className={styles.meta}>
            Kód člověka (z Kámošů) se zadává v části Já a ověření, Instituce.
          </p>
        </Card>
      ) : (
        <Card title="Nejsi správce">
          <p className={styles.meta}>
            Členy mění jen správce odboru. V ostrém provozu správce jmenuje město. Pro předvedení se
            správcem můžeš stát jedním klepnutím.
          </p>
          <Button
            variant="outline"
            disabled={busy || !current || identity.tier === 'anonymous'}
            data-testid="take-admin"
            onClick={() =>
              void run(async () => {
                await officeApi.takeAdmin(current);
                toast.show('Jsi správce odboru (naoko).');
              })
            }
          >
            Stát se správcem odboru (naoko)
          </Button>
        </Card>
      )}
      {error ? (
        <p className={styles.error} role="alert" data-testid="error">
          {error}
        </p>
      ) : null}
      <Tag tone="warn">úřední zařízení jsou v demu naoko</Tag>
    </div>
  );
}
