import { RecordTypes, type BodyOf } from '@beroun/records';
import { Button, Card, Field, Tag, useToast } from '@beroun/ui';
import { useState } from 'react';
import { useRecords } from '../../records/useRecords';
import ChildEnroll from './ChildEnroll';
import { STATE_LABELS, type EnrollmentGroup } from './data';
import {
  ErrorLine,
  bodyOf,
  formatWhen,
  fromLocalInput,
  styles,
  toLocalInput,
  useAction,
  useRecordList,
} from './shared';

type EventBody = BodyOf<'event'>;

function NewCourse({ club, onDone }: { club: string; onDone: () => void }) {
  const { create } = useRecords();
  const toast = useToast();
  const action = useAction();
  const [kind, setKind] = useState<'course' | 'camp'>('course');
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [start, setStart] = useState(() => toLocalInput(new Date(Date.now() + 7 * 86_400_000)));
  const [end, setEnd] = useState('');
  const [price, setPrice] = useState('');

  return (
    <Card title="Vypsat kroužek nebo tábor">
      <label className={styles.label}>
        Co to je
        <select
          className={styles.select}
          value={kind}
          onChange={(e) => setKind(e.target.value as 'course' | 'camp')}
        >
          <option value="course">Kroužek</option>
          <option value="camp">Tábor</option>
        </select>
      </label>
      <Field
        label="Název"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        data-testid="course-title"
      />
      <label className={styles.label}>
        Popis
        <textarea
          className={styles.textarea}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <Field
        label="Cena (třeba 1 200 Kč)"
        value={price}
        onChange={(e) => setPrice(e.target.value)}
        data-testid="course-price"
        hint="Platba je v demu naoko."
      />
      <Field
        label="Začátek"
        type="datetime-local"
        value={start}
        onChange={(e) => setStart(e.target.value)}
      />
      <Field
        label="Konec (nepovinné)"
        type="datetime-local"
        value={end}
        onChange={(e) => setEnd(e.target.value)}
      />
      <ErrorLine error={action.error} />
      <Button
        disabled={action.busy}
        data-testid="course-create"
        onClick={() =>
          void action.run(async () => {
            if (!title.trim()) throw new Error('Napiš název.');
            const lines = [text.trim(), price.trim() ? `Cena: ${price.trim()}` : ''].filter(
              Boolean,
            );
            await create(
              'event',
              {
                title: title.trim(),
                ...(lines.length ? { text: lines.join('\n') } : {}),
                startsAt: fromLocalInput(start),
                ...(end ? { endsAt: fromLocalInput(end) } : {}),
                audience: [kind, 'děti'],
              },
              { actingFor: club },
            );
            toast.show('Je vypsáno. Rodiče přihlásí dítě.');
            setTitle('');
            onDone();
          })
        }
      >
        Vypsat
      </Button>
    </Card>
  );
}

/** Courses and camps of a club: a parent applies a child, the club decides, payment is naoko. */
export default function Courses({
  club,
  groups,
  isMember,
  onChanged,
}: {
  club: string;
  groups: EnrollmentGroup[];
  isMember: boolean;
  onChanged: () => void;
}) {
  const events = useRecordList(
    { type: RecordTypes.event.type, actingFor: club, limit: 100 },
    { watch: [RecordTypes.event.type] },
  );
  const courses = events.items.filter((i) => {
    const a = bodyOf<EventBody>(i).audience;
    return a?.includes('course') || a?.includes('camp');
  });
  return (
    <div className={styles.stack}>
      <Card title="Kroužky a tábory">
        {courses.length === 0 ? <p className={styles.meta}>Zatím nic není vypsané.</p> : null}
        <ul className={styles.list} data-testid="course-list">
          {courses.map((item) => {
            const body = bodyOf<EventBody>(item);
            const price = /Cena: (.+)/.exec(body.text ?? '')?.[1];
            const mine = groups.filter(
              (g) => g.course === item.hash && g.state === 'accepted',
            ).length;
            return (
              <li key={item.hash} className={styles.stack}>
                <div>
                  <strong>{body.title}</strong>{' '}
                  <Tag>{body.audience?.includes('camp') ? 'tábor' : 'kroužek'}</Tag>
                  <p className={styles.meta}>
                    {formatWhen(body.startsAt)}
                    {price ? ` · ${price}` : ''}
                    {isMember ? ` · přijatých: ${mine}` : ''}
                  </p>
                  {body.text ? <p>{body.text}</p> : null}
                </div>
                {!isMember ? (
                  <ChildEnroll
                    club={club}
                    course={item.hash}
                    price={price}
                    groups={groups}
                    onChanged={onChanged}
                  />
                ) : (
                  <p className={styles.meta}>
                    Přihlášky vidíš v oddíle Přihlášky. Stav: {STATE_LABELS.applied}.
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </Card>
      {isMember ? <NewCourse club={club} onDone={events.reload} /> : null}
    </div>
  );
}
