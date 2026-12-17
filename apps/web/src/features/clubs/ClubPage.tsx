import { RecordTypes, type BodyOf } from '@beroun/records';
import { Button, Card, Switch, Tag, useToast } from '@beroun/ui';
import { useState } from 'react';
import { useParams } from 'react-router';
import { useIdentity } from '../../identity/useIdentity';
import { useRecords } from '../../records/useRecords';
import { Cover } from '../../visual/Cover';
import { emojiFor } from '../../visual/emoji';
import ChildEnroll from './ChildEnroll';
import Courses from './Courses';
import Requests from './Requests';
import Trainings from './Trainings';
import { STATE_LABELS, useEnrollments } from './data';
import {
  Back,
  ErrorLine,
  bodyOf,
  styles,
  useAction,
  useInstitution,
  useRecordList,
} from './shared';

type ClubBody = BodyOf<'club'>;

function Posts({ club, isMember }: { club: string; isMember: boolean }) {
  const { create } = useRecords();
  const action = useAction();
  const [text, setText] = useState('');
  // Package 05 (Dění) will bring the full feed. Here is a minimal list of the club's own posts.
  const posts = useRecordList(
    { type: RecordTypes.post.type, actingFor: club, limit: 20 },
    { watch: [RecordTypes.post.type] },
  );
  return (
    <Card title="Příspěvky spolku">
      {posts.items.length === 0 ? <p className={styles.meta}>Spolek zatím nic nenapsal.</p> : null}
      <ul className={styles.list} data-testid="club-posts">
        {posts.items.map((item) => (
          <li key={item.hash} className={styles.item}>
            <span className={styles.itemText}>
              <span>{bodyOf<BodyOf<'post'>>(item).text}</span>
              <span className={styles.meta}>
                {new Date(item.record.createdAt).toLocaleDateString('cs-CZ')}
              </span>
            </span>
          </li>
        ))}
      </ul>
      {isMember ? (
        <>
          <label className={styles.label}>
            Napsat za spolek
            <textarea
              className={styles.textarea}
              value={text}
              onChange={(e) => setText(e.target.value)}
              data-testid="club-post-text"
            />
          </label>
          <ErrorLine error={action.error} />
          <Button
            disabled={action.busy || !text.trim()}
            onClick={() =>
              void action.run(async () => {
                await create(
                  'post',
                  { text: text.trim(), context: `club:${club}` },
                  { actingFor: club },
                );
                setText('');
                posts.reload();
              })
            }
          >
            Zveřejnit
          </Button>
        </>
      ) : null}
    </Card>
  );
}

function EditPage({
  club,
  current,
  onDone,
}: {
  club: string;
  current?: ClubBody;
  onDone: () => void;
}) {
  const { create } = useRecords();
  const action = useAction();
  const toast = useToast();
  const [description, setDescription] = useState(current?.description ?? '');
  const [recruiting, setRecruiting] = useState(current?.recruiting ?? true);
  const [roles, setRoles] = useState((current?.roles ?? ['trenér', 'člen']).join(', '));
  return (
    <Card title="Stránka spolku">
      <label className={styles.label}>
        Popis
        <textarea
          className={styles.textarea}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          data-testid="club-description"
        />
      </label>
      <Switch label="Hledáme nové členy" checked={recruiting} onChange={setRecruiting} />
      <label className={styles.label}>
        Role (oddělené čárkou)
        <input className={styles.select} value={roles} onChange={(e) => setRoles(e.target.value)} />
      </label>
      <ErrorLine error={action.error} />
      <Button
        disabled={action.busy}
        data-testid="club-save"
        onClick={() =>
          void action.run(async () => {
            if (!description.trim()) throw new Error('Napiš aspoň větu o spolku.');
            await create(
              'club',
              {
                institution: club,
                description: description.trim(),
                recruiting,
                roles: roles
                  .split(',')
                  .map((r) => r.trim())
                  .filter(Boolean),
              },
              { actingFor: club },
            );
            toast.show('Stránka spolku je uložená.');
            onDone();
          })
        }
      >
        Uložit
      </Button>
    </Card>
  );
}

export default function ClubPage() {
  const id = decodeURIComponent(useParams().id ?? '');
  const { identity } = useIdentity();
  const { create } = useRecords();
  const toast = useToast();
  const action = useAction();
  const [tick, setTick] = useState(0);
  const detail = useInstitution(id, tick);
  const page = useRecordList(
    { type: RecordTypes.club.type, subject: id, limit: 1 },
    { watch: [RecordTypes.club.type] },
  );
  const enrollments = useEnrollments(id);
  const [editing, setEditing] = useState(false);

  if (!detail) {
    return (
      <div className={styles.stack}>
        <Back to="/app/spolky">Spolky</Back>
        <p className={styles.meta}>Načítám…</p>
      </div>
    );
  }
  const club = page.items[0] ? bodyOf<ClubBody>(page.items[0]) : undefined;
  const me = detail.members.find((m) => m.identity === identity);
  const isMember = me?.role === 'admin' || me?.role === 'member';
  const isAdmin = me?.role === 'admin';
  const myJoin = enrollments.groups.find((g) => g.applicant === identity && !g.child && !g.course);
  const pending = myJoin?.state === 'applied';

  async function join() {
    await create(
      'enrollment',
      { institution: id, applicant: identity as string, status: 'applied' },
      { visibility: 'private', audience: [id], instance: detail?.instance },
    );
    enrollments.reload();
    toast.show('Žádost odešla spolku.');
  }

  return (
    <div className={styles.stack}>
      <Back to="/app/spolky">Spolky</Back>
      <Cover emoji={emojiFor(`${detail.name} ${detail.description ?? ''}`, '🤝')} fillKey={id} />
      <h1 className={styles.title}>{detail.name}</h1>
      <div className={styles.row}>
        {club?.recruiting ? <Tag tone="accent">nábor</Tag> : null}
        {isMember ? (
          <Tag tone="success">jsem {me?.role === 'admin' ? 'správce' : 'člen'}</Tag>
        ) : null}
      </div>
      <p>{club?.description ?? detail.description ?? 'Spolek zatím nenapsal popis.'}</p>

      {!isMember && club?.recruiting ? (
        <Card title="Nábor">
          {pending ? (
            <p className={styles.ok} data-testid="join-state">
              Žádost čeká na spolek.
            </p>
          ) : (
            <>
              {myJoin ? (
                <p className={styles.meta}>Poslední žádost: {STATE_LABELS[myJoin.state]}.</p>
              ) : null}
              <Button
                variant="accent"
                disabled={action.busy || !identity}
                onClick={() => void action.run(join)}
                data-testid="join"
              >
                Chci se přidat
              </Button>
            </>
          )}
          <ErrorLine error={action.error} />
        </Card>
      ) : null}

      {!isMember ? (
        <Card title="Přihlásit dítě do oddílu">
          <ChildEnroll club={id} groups={enrollments.groups} onChanged={enrollments.reload} />
        </Card>
      ) : null}

      <Card title="Členové a role">
        <ul className={styles.list} data-testid="club-members">
          {detail.members.map((member) => (
            <li key={member.identity} className={styles.item}>
              <strong>{member.nickname ?? 'člen'}</strong>
              <span className={styles.meta}>
                {member.title ??
                  (member.role === 'admin'
                    ? 'správce'
                    : member.role === 'member'
                      ? 'člen'
                      : 'jen čtení')}
              </span>
            </li>
          ))}
        </ul>
        {club?.roles?.length ? (
          <p className={styles.meta}>Role ve spolku: {club.roles.join(', ')}</p>
        ) : null}
      </Card>

      {isMember ? (
        <Requests
          club={id}
          detail={detail}
          groups={enrollments.groups}
          isAdmin={isAdmin}
          onChanged={() => {
            enrollments.reload();
            setTick((n) => n + 1);
          }}
        />
      ) : null}

      <Trainings club={id} detail={detail} groups={enrollments.groups} isMember={isMember} />
      <Courses
        club={id}
        groups={enrollments.groups}
        isMember={isMember}
        onChanged={enrollments.reload}
      />
      <Posts club={id} isMember={isMember} />

      {isMember ? (
        <>
          <Button variant="outline" onClick={() => setEditing(!editing)} aria-expanded={editing}>
            Upravit stránku spolku
          </Button>
          {editing ? (
            <EditPage
              club={id}
              current={club}
              onDone={() => {
                setEditing(false);
                page.reload();
              }}
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}
