import { RecordTypes, type BodyOf, type RecordItem } from '@beroun/records';
import { Button, Card, Field, Tag, useToast } from '@beroun/ui';
import { useEffect, useState } from 'react';
import { nameOf, useNicknames } from '../../identity/data';
import { useIdentity } from '../../identity/useIdentity';
import { useRecords } from '../../records/useRecords';
import type { InstitutionDetail } from '../../identity/api';
import { type EnrollmentGroup } from './data';
import {
  ErrorLine,
  authedGet,
  bodyOf,
  formatWhen,
  fromLocalInput,
  styles,
  toLocalInput,
  useAction,
  useRecordList,
} from './shared';

type Attendance = BodyOf<'attendance'>;
type EventBody = BodyOf<'event'>;

interface RosterEntry {
  participant: string;
  parent: string | null;
}

const MARKS: Record<string, string> = {
  present: 'přítomen',
  absent: 'chybí',
  excused: 'omluven',
};

function Attendance({
  training,
  club,
  detail,
  groups,
  canEdit,
}: {
  training: RecordItem;
  club: string;
  detail: InstitutionDetail;
  groups: EnrollmentGroup[];
  canEdit: boolean;
}) {
  const { identity } = useIdentity();
  const { create } = useRecords();
  const action = useAction();
  const toast = useToast();
  const marks = useRecordList(
    { type: RecordTypes.attendance.type, subject: training.hash, limit: 200 },
    { watch: [RecordTypes.attendance.type] },
  );
  const [roster, setRoster] = useState<RosterEntry[]>([]);
  useEffect(() => {
    if (!canEdit) return;
    let active = true;
    void authedGet<{ participants: (RosterEntry & { course: string | null })[] }>(
      `/api/clubs/${encodeURIComponent(club)}/roster`,
    )
      .then((res) => active && setRoster(res.participants.filter((p) => !p.course)))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [club, canEdit, groups]);

  const latest = new Map<string, string>();
  for (const item of marks.items) {
    const body = bodyOf<Attendance>(item);
    if (body.participant && !latest.has(body.participant))
      latest.set(body.participant, body.status);
  }
  const members = detail.members
    .filter((m) => m.role === 'member')
    .map((m) => ({ participant: m.identity, parent: null }));
  const people: RosterEntry[] = canEdit ? [...roster, ...members] : [];
  // A parent sees only their own accepted children (the server shows nothing else anyway).
  const myChildren: RosterEntry[] = groups
    .filter((g) => g.state === 'accepted' && g.child && !g.course && g.applicant === identity)
    .map((g) => ({ participant: g.child as string, parent: g.applicant }));
  const names = useNicknames([...people, ...myChildren].map((p) => p.participant));

  async function mark(person: RosterEntry, status: 'present' | 'absent' | 'excused') {
    const trainer = canEdit && status !== 'excused';
    await create(
      'attendance',
      { event: training.hash, status, participant: person.participant },
      trainer
        ? {
            visibility: 'private',
            actingFor: club,
            audience: [person.parent ?? person.participant],
          }
        : { visibility: 'private', audience: [club] },
    );
    marks.reload();
    toast.show(status === 'excused' ? 'Omluvenka je odeslaná trenérovi.' : 'Docházka je zapsaná.');
  }

  const rows = canEdit ? people : myChildren;
  if (rows.length === 0) {
    return (
      <p className={styles.meta}>
        {canEdit ? 'Na soupisce zatím nikdo není.' : 'Tvoje dítě tu zatím není přijaté.'}
      </p>
    );
  }
  return (
    <div className={styles.stack}>
      <ul className={styles.list} data-testid="attendance-list">
        {rows.map((person) => {
          const name = nameOf(names, person.participant);
          const status = latest.get(person.participant);
          return (
            <li key={person.participant} className={styles.item}>
              <span className={styles.itemText}>
                <strong>{name}</strong>
                <span className={styles.meta} data-testid="attendance-state">
                  {status ? MARKS[status] : 'bez záznamu'}
                </span>
              </span>
              <span className={styles.row}>
                {canEdit ? (
                  <>
                    <Button
                      size="sm"
                      disabled={action.busy}
                      aria-label={`Přítomen: ${name}`}
                      onClick={() => void action.run(() => mark(person, 'present'))}
                    >
                      Přítomen
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={action.busy}
                      aria-label={`Chybí: ${name}`}
                      onClick={() => void action.run(() => mark(person, 'absent'))}
                    >
                      Chybí
                    </Button>
                  </>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={action.busy || status === 'excused'}
                    aria-label={`Omluvit: ${name}`}
                    onClick={() => void action.run(() => mark(person, 'excused'))}
                  >
                    Omluvit
                  </Button>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      <ErrorLine error={action.error} />
    </div>
  );
}

function NewTrainings({ club, onDone }: { club: string; onDone: () => void }) {
  const { create } = useRecords();
  const toast = useToast();
  const action = useAction();
  const [title, setTitle] = useState('Trénink');
  const [place, setPlace] = useState('');
  const [start, setStart] = useState(() => toLocalInput(new Date(Date.now() + 86_400_000)));
  const [minutes, setMinutes] = useState('90');
  const [weeks, setWeeks] = useState('4');

  async function submit() {
    const count = Math.max(1, Math.min(12, Number(weeks) || 1));
    const first = new Date(fromLocalInput(start));
    for (let i = 0; i < count; i++) {
      const at = new Date(first);
      at.setDate(at.getDate() + 7 * i);
      await create(
        'event',
        {
          title: title.trim() || 'Trénink',
          startsAt: at.toISOString(),
          endsAt: new Date(at.getTime() + (Number(minutes) || 60) * 60_000).toISOString(),
          ...(place.trim() ? { place: { name: place.trim() } } : {}),
          audience: ['training'],
        },
        { actingFor: club },
      );
    }
    toast.show(
      count === 1 ? 'Trénink je v kalendáři.' : `Opakované tréninky (${count}) jsou v kalendáři.`,
    );
    onDone();
  }

  return (
    <Card title="Naplánovat tréninky">
      <Field label="Název" value={title} onChange={(e) => setTitle(e.target.value)} />
      <Field label="Místo" value={place} onChange={(e) => setPlace(e.target.value)} />
      <Field
        label="První termín"
        type="datetime-local"
        value={start}
        onChange={(e) => setStart(e.target.value)}
      />
      <Field
        label="Délka v minutách"
        type="number"
        min={15}
        value={minutes}
        onChange={(e) => setMinutes(e.target.value)}
      />
      <Field
        label="Kolik týdnů za sebou"
        type="number"
        min={1}
        max={12}
        value={weeks}
        onChange={(e) => setWeeks(e.target.value)}
        hint="Každý termín je vlastní akce v kalendáři."
      />
      <ErrorLine error={action.error} />
      <Button
        disabled={action.busy}
        onClick={() => void action.run(submit)}
        data-testid="training-create"
      >
        Naplánovat
      </Button>
    </Card>
  );
}

/** Trainings of a club: upcoming dates, attendance for the trainer, excuses for the parent. */
export default function Trainings({
  club,
  detail,
  groups,
  isMember,
}: {
  club: string;
  detail: InstitutionDetail;
  groups: EnrollmentGroup[];
  isMember: boolean;
}) {
  const events = useRecordList(
    { type: RecordTypes.event.type, actingFor: club, limit: 100 },
    { watch: [RecordTypes.event.type] },
  );
  const [open, setOpen] = useState<string | null>(null);
  const trainings = events.items
    .filter((i) => bodyOf<EventBody>(i).audience?.includes('training'))
    .sort((a, b) => bodyOf<EventBody>(a).startsAt.localeCompare(bodyOf<EventBody>(b).startsAt));

  return (
    <div className={styles.stack}>
      <Card title="Tréninky">
        {trainings.length === 0 ? (
          <p className={styles.meta}>Zatím žádné nejsou naplánované.</p>
        ) : null}
        <ul className={styles.list} data-testid="training-list">
          {trainings.map((item) => {
            const body = bodyOf<EventBody>(item);
            const isOpen = open === item.hash;
            return (
              <li key={item.hash} className={styles.stack}>
                <span className={styles.item}>
                  <span className={styles.itemText}>
                    <strong>{body.title}</strong>
                    <span className={styles.meta}>
                      {formatWhen(body.startsAt)}
                      {body.place ? ` · ${body.place.name}` : ''}
                    </span>
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    aria-expanded={isOpen}
                    onClick={() => setOpen(isOpen ? null : item.hash)}
                  >
                    {isMember ? 'Docházka' : 'Omluvit'}
                  </Button>
                </span>
                {isOpen ? (
                  <Attendance
                    training={item}
                    club={club}
                    detail={detail}
                    groups={groups}
                    canEdit={isMember}
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
        <Tag>Docházku vidí jen spolek a rodiče</Tag>
      </Card>
      {isMember ? <NewTrainings club={club} onDone={events.reload} /> : null}
    </div>
  );
}
