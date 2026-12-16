import { RecordTypes } from '@beroun/records';
import { Button, Card, Field, Tag, useToast } from '@beroun/ui';
import { useEffect, useState } from 'react';
import { useIdentity } from '../../identity/useIdentity';
import { useRecords } from '../../records/useRecords';
import {
  ErrorLine,
  bodyOf,
  formatWhen,
  styles,
  useAction,
  useInstitutions,
  useMyInstitutions,
} from '../clubs/shared';
import { useBadgesOf, type ChallengeBody } from './data';

interface Group {
  id: string;
  name: string;
  kind: string;
  members: number;
  participants: number;
  badges: number;
}

function Leaderboard({ challenge }: { challenge: string }) {
  const [groups, setGroups] = useState<Group[] | null>(null);
  useEffect(() => {
    let active = true;
    void fetch(`/api/badges/leaderboard?challenge=${challenge}`, { credentials: 'same-origin' })
      .then((res) => (res.ok ? (res.json() as Promise<{ groups: Group[] }>) : null))
      .then((json) => active && setGroups(json?.groups ?? []))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [challenge]);
  if (!groups) return <p className={styles.meta}>Načítám žebříček…</p>;
  const shown = groups.filter((g) => g.badges > 0);
  if (!shown.length)
    return <p className={styles.meta}>Žádná skupina zatím odznak nemá. Buď první.</p>;
  return (
    <ol className={styles.list} aria-label="Žebříček skupin" data-testid="leaderboard">
      {shown.map((group, index) => (
        <li key={group.id} className={styles.item}>
          <span className={styles.itemText}>
            <strong>
              {index + 1}. {group.name}
            </strong>
            <span className={styles.meta}>
              {group.kind === 'school' ? 'třída nebo škola' : 'spolek'} · {group.participants} z{' '}
              {group.members} členů se zapojilo
            </span>
          </span>
          <Tag tone="accent">{group.badges} odznaků</Tag>
        </li>
      ))}
    </ol>
  );
}

function NewChallenge({ onDone }: { onDone: () => void }) {
  const mine = useMyInstitutions();
  const { instance, create } = useRecords();
  const institutions = useInstitutions(instance);
  const toast = useToast();
  const action = useAction();
  const [institution, setInstitution] = useState('');
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [badges, setBadges] = useState('misto1: První místo\nmisto2: Druhé místo');
  const options = mine
    .map((m) => ({
      id: m.institution,
      name: institutions.find((i) => i.id === m.institution)?.name,
    }))
    .filter((o) => o.name);
  if (!options.length) {
    return (
      <p className={styles.meta}>
        Výzvu může vyhlásit člen instituce nebo spolku. Přepni se třeba na Trenéra v přepínači rolí.
      </p>
    );
  }

  async function submit() {
    const parsed = badges
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [id, ...rest] = line.split(':');
        return {
          id: (id ?? '').trim().slice(0, 40),
          title: rest.join(':').trim() || (id ?? '').trim(),
        };
      });
    if (!title.trim() || !parsed.length) throw new Error('Napiš název a aspoň jeden odznak.');
    await create(
      'challenge',
      { title: title.trim(), text: text.trim() || title.trim(), badges: parsed },
      { actingFor: institution || options[0]?.id },
    );
    toast.show('Výzva je venku.');
    setTitle('');
    setText('');
    onDone();
  }

  return (
    <div className={styles.stack}>
      <label className={styles.label}>
        Za koho
        <select
          className={styles.select}
          value={institution || options[0]?.id}
          onChange={(e) => setInstitution(e.target.value)}
        >
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      </label>
      <Field label="Název výzvy" value={title} onChange={(e) => setTitle(e.target.value)} />
      <label className={styles.label}>
        Popis
        <textarea
          className={styles.textarea}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <label className={styles.label}>
        Odznaky (řádek: kód: název)
        <textarea
          className={styles.textarea}
          value={badges}
          onChange={(e) => setBadges(e.target.value)}
        />
      </label>
      <ErrorLine error={action.error} />
      <Button onClick={() => void action.run(submit)} disabled={action.busy}>
        Vyhlásit výzvu
      </Button>
    </div>
  );
}

/** Seasonal series of badges with progress, and the leaderboard of groups (never of people). */
export default function Challenges() {
  const { identity } = useIdentity();
  const { badges, challenges } = useBadgesOf(identity);
  const [open, setOpen] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const mine = new Set(
    badges.filter((b) => b.body.challenge).map((b) => `${b.body.challenge}|${b.body.badge}`),
  );

  return (
    <div className={styles.stack}>
      <p className={styles.lead}>
        Výzva je řada odznaků. Soutěží se ve skupinách (třídy a spolky), ne mezi lidmi: žebříček
        jednotlivců tu nenajdeš.
      </p>
      {challenges.items.length === 0 && challenges.loaded ? (
        <p className={styles.meta}>Žádná výzva zatím není.</p>
      ) : null}
      <ul className={styles.list} data-testid="challenge-list">
        {challenges.items.map((item) => {
          const body = bodyOf<ChallengeBody>(item);
          const done = body.badges.filter((b) => mine.has(`${item.hash}|${b.id}`)).length;
          const total = body.badges.length;
          return (
            <li key={item.hash}>
              <Card title={body.title}>
                <p className={styles.meta}>
                  {item.instanceName}
                  {body.endsAt ? ` · do ${formatWhen(body.endsAt)}` : ''}
                </p>
                <p>{body.text}</p>
                <div
                  className={styles.bar}
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={total}
                  aria-valuenow={done}
                  aria-label={`Postup: ${done} z ${total}`}
                >
                  <span style={{ width: `${(done / total) * 100}%` }} />
                </div>
                <p className={styles.meta}>
                  {done} z {total} odznaků
                </p>
                <ul className={styles.row} aria-label="Odznaky výzvy">
                  {body.badges.map((b) => (
                    <li key={b.id} style={{ listStyle: 'none' }}>
                      <Tag tone={mine.has(`${item.hash}|${b.id}`) ? 'success' : 'neutral'}>
                        {mine.has(`${item.hash}|${b.id}`) ? '✓ ' : ''}
                        {b.title}
                      </Tag>
                    </li>
                  ))}
                </ul>
                <Button
                  variant="outline"
                  size="sm"
                  aria-expanded={open === item.hash}
                  onClick={() => setOpen(open === item.hash ? null : item.hash)}
                >
                  {open === item.hash ? 'Skrýt žebříček skupin' : 'Žebříček skupin'}
                </Button>
                {open === item.hash ? <Leaderboard challenge={item.hash} /> : null}
              </Card>
            </li>
          );
        })}
      </ul>
      <Button variant="outline" onClick={() => setCreating(!creating)} aria-expanded={creating}>
        Vyhlásit novou výzvu
      </Button>
      {creating ? <NewChallenge onDone={() => challenges.reload()} /> : null}
      <p className={styles.meta}>Typ záznamu: {RecordTypes.challenge.type}</p>
    </div>
  );
}
