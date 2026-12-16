import { Button, Card, Field, Tag, useToast } from '@beroun/ui';
import { useCallback, useEffect, useState } from 'react';
import { ALL_ROLES, OWN_ROLE } from '../../demo/roles';
import { identityCall, type InstitutionDetail, type InstitutionSummary } from '../../identity/api';
import { CODE_KINDS, checkPersonCode, type PersonCodeData } from '../../identity/codes';
import { characterIdentity } from '../../identity/data';
import { identityStore } from '../../identity/store';
import { useIdentity } from '../../identity/useIdentity';
import { useRecords } from '../../records/useRecords';
import { Back, CodeInput, ErrorLine, useAction } from './components';
import styles from './identity.module.css';

const KINDS: { id: string; label: string }[] = [
  { id: 'club', label: 'Spolek nebo oddíl' },
  { id: 'business', label: 'Podnik' },
  { id: 'school', label: 'Škola' },
  { id: 'library', label: 'Knihovna' },
  { id: 'museum', label: 'Muzeum' },
  { id: 'other', label: 'Jiné' },
];

const ROLE_LABELS = { admin: 'správce', member: 'člen', readonly: 'jen čtení' } as const;
type MemberRole = keyof typeof ROLE_LABELS;

function Detail({ id, onChanged }: { id: string; onChanged: () => void }) {
  const identity = useIdentity();
  const { create } = useRecords();
  const toast = useToast();
  const action = useAction();
  const [detail, setDetail] = useState<InstitutionDetail | null>(null);
  const [role, setRole] = useState<MemberRole>('member');
  const [title, setTitle] = useState('');
  const [sim, setSim] = useState('tourist');

  const [tick, setTick] = useState(0);
  useEffect(() => {
    let active = true;
    void fetch(`/api/identity/institutions/${encodeURIComponent(id)}`, {
      credentials: 'same-origin',
    })
      .then((res) => (res.ok ? (res.json() as Promise<InstitutionDetail>) : null))
      .then((next) => active && next && setDetail(next))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [id, tick, identity.info?.memberships]);
  const load = useCallback(async () => setTick((n) => n + 1), []);

  const mine = detail?.members.find((m) => m.identity === identity.identity);
  const isAdmin = mine?.role === 'admin';

  async function setMember(
    member: string,
    memberRole: MemberRole | 'removed',
    memberTitle?: string,
  ) {
    if (!detail) return;
    await create(
      'membership',
      {
        institution: id,
        member,
        role: memberRole,
        ...(memberTitle ? { title: memberTitle } : {}),
      },
      { actingFor: id, instance: detail.instance },
    );
    await load();
    onChanged();
  }

  if (!detail) return <p className={styles.meta}>Načítám…</p>;

  return (
    <Card title={detail.name} data-testid="institution-detail">
      <p className={styles.meta}>
        {detail.description ?? 'Bez popisu.'} Moje role:{' '}
        <strong>{mine ? ROLE_LABELS[mine.role] : 'nejsem člen'}</strong>
      </p>
      <ul className={styles.list} data-testid="member-list">
        {detail.members.map((member) => (
          <li key={member.identity} className={styles.item}>
            <span className={styles.itemText}>
              <strong>{member.nickname ?? member.identity.slice(0, 14)}</strong>
              <span className={styles.meta}>
                {ROLE_LABELS[member.role]}
                {member.title ? `, ${member.title}` : ''}
              </span>
            </span>
            {isAdmin ? (
              <span className={styles.row}>
                <select
                  className={styles.select}
                  aria-label={`Role: ${member.nickname ?? 'člen'}`}
                  value={member.role}
                  onChange={(e) =>
                    void action.run(() =>
                      setMember(member.identity, e.target.value as MemberRole, member.title),
                    )
                  }
                >
                  {Object.entries(ROLE_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={action.busy}
                  onClick={() => void action.run(() => setMember(member.identity, 'removed'))}
                >
                  Odebrat
                </Button>
              </span>
            ) : null}
          </li>
        ))}
      </ul>
      {isAdmin ? (
        <>
          <h3>Přidat člena</h3>
          <label className={styles.label}>
            Role
            <select
              className={styles.select}
              value={role}
              onChange={(e) => setRole(e.target.value as MemberRole)}
            >
              {Object.entries(ROLE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <Field
            label="Funkce (nepovinné)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <CodeInput
            label="Kód člověka (z Kámošů, Můj kód)"
            submitLabel="Přidat člena"
            busy={action.busy}
            testId="member-code-input"
            onSubmit={(code) =>
              void action.run(async () => {
                const checked = await checkPersonCode<PersonCodeData>(code, CODE_KINDS.friend);
                await setMember(checked.data.identity, role, title.trim() || undefined);
                toast.show(`Přidáno: ${checked.data.nickname ?? 'člen'}.`);
              })
            }
          />
          <label className={styles.label}>
            Pro předvedení: přidat postavu
            <select
              className={styles.select}
              value={sim}
              onChange={(e) => setSim(e.target.value)}
              data-testid="member-sim"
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
            variant="outline"
            disabled={action.busy}
            data-testid="member-sim-add"
            onClick={() =>
              void action.run(async () => {
                const persona = await characterIdentity(sim);
                await setMember(persona.identity, role, title.trim() || undefined);
              })
            }
          >
            Přidat postavu
          </Button>
        </>
      ) : null}
      <ErrorLine error={action.error} />
    </Card>
  );
}

export default function Institutions() {
  const identity = useIdentity();
  const toast = useToast();
  const action = useAction();
  const [list, setList] = useState<InstitutionSummary[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [kind, setKind] = useState('club');

  const [tick, setTick] = useState(0);
  useEffect(() => {
    let active = true;
    void fetch(`/api/identity/institutions?instance=${encodeURIComponent(identity.instance)}`, {
      credentials: 'same-origin',
    })
      .then((res) =>
        res.ok ? (res.json() as Promise<{ institutions: InstitutionSummary[] }>) : null,
      )
      .then((next) => active && next && setList(next.institutions))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [identity.instance, tick, identity.info?.memberships]);
  const load = useCallback(async () => setTick((n) => n + 1), []);

  const memberOf = new Set(identity.info?.memberships.map((m) => m.institution));

  return (
    <div className={styles.stack}>
      <Back />
      <h1 className={styles.title}>Instituce</h1>
      <p className={styles.lead}>
        Odbor úřadu, škola, spolek nebo podnik vystupuje pod skutečným názvem a má seznam členů s
        rolemi. Odebraný člen hned ztratí přístup k tomu, co instituci patří.
      </p>

      <Card title="Instituce v téhle instanci">
        {list.length === 0 ? <p className={styles.meta}>Zatím žádné.</p> : null}
        <ul className={styles.list} data-testid="institution-list">
          {list.map((institution) => (
            <li key={institution.id}>
              <button
                type="button"
                className={styles.choice}
                aria-pressed={selected === institution.id}
                onClick={() => setSelected(institution.id)}
              >
                <span className={styles.itemText}>
                  <strong>{institution.name}</strong>
                  <span className={styles.meta}>
                    {KINDS.find((k) => k.id === institution.kind)?.label ??
                      (institution.kind === 'office' || institution.kind === 'department'
                        ? 'Úřad města'
                        : institution.kind)}
                    , členů: {institution.members}
                  </span>
                </span>
                {memberOf.has(institution.id) ? <Tag tone="accent">jsem člen</Tag> : null}
              </button>
            </li>
          ))}
        </ul>
      </Card>

      {selected ? <Detail id={selected} onChanged={() => void load()} /> : null}

      <Card title="Založit instituci">
        <p className={styles.meta}>
          V ostrém provozu by instituci založilo město po ověření žádosti. V demu ji založí každý
          ověřený a stane se jejím správcem.
        </p>
        <Field
          label="Název"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={200}
        />
        <label className={styles.label}>
          Druh
          <select className={styles.select} value={kind} onChange={(e) => setKind(e.target.value)}>
            {KINDS.map((k) => (
              <option key={k.id} value={k.id}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
        <ErrorLine error={action.error} />
        <Button
          variant="accent"
          block
          disabled={action.busy || !name.trim()}
          data-testid="institution-create"
          onClick={() =>
            void action.run(async () => {
              const res = await identityCall<{ id: string }>(
                await identityStore.current(),
                'POST',
                '/institutions',
                { instance: identity.instance, name: name.trim(), kind },
              );
              setName('');
              await identity.refresh();
              await load();
              setSelected(res.id);
              toast.show('Instituce je založená.');
            })
          }
        >
          Založit instituci
        </Button>
      </Card>
    </div>
  );
}
