import {
  HOURS_REWARDS,
  RecordTypes,
  creditBalance,
  type BodyOf,
  type RecordItem,
} from '@beroun/records';
import { Button, Card, Field, Tag, useToast } from '@beroun/ui';
import { useState } from 'react';
import { useNicknames, nameOf } from '../../identity/data';
import { useIdentity } from '../../identity/useIdentity';
import { useRecords } from '../../records/useRecords';
import {
  ErrorLine,
  QrCode,
  bodyOf,
  formatWhen,
  fromLocalInput,
  styles,
  toLocalInput,
  useAction,
  useInstitutions,
  useMyInstitutions,
  useRecordList,
} from '../clubs/shared';

type Shift = BodyOf<'volunteerShift'>;
type Confirmation = BodyOf<'hoursConfirmation'>;
type Redemption = BodyOf<'rewardRedemption'>;
type Attendance = BodyOf<'attendance'>;

function cardCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const part = () =>
    Array.from(
      crypto.getRandomValues(new Uint8Array(4)),
      (b) => alphabet[b % alphabet.length],
    ).join('');
  return `BH-${part()}-${part()}`;
}

function NewShift({ onDone }: { onDone: () => void }) {
  const mine = useMyInstitutions();
  const { instance, create } = useRecords();
  const institutions = useInstitutions(instance);
  const toast = useToast();
  const action = useAction();
  const [institution, setInstitution] = useState('');
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [hours, setHours] = useState('3');
  const [start, setStart] = useState(() => toLocalInput(new Date(Date.now() + 86_400_000)));
  const options = mine
    .map((m) => ({
      id: m.institution,
      name: institutions.find((i) => i.id === m.institution)?.name,
    }))
    .filter((o) => o.name);
  if (!options.length) return null;
  return (
    <Card title="Nabídnout práci">
      <label className={styles.label}>
        Za koho
        <select
          className={styles.select}
          value={institution || options[0]?.id}
          onChange={(e) => setInstitution(e.target.value)}
          data-testid="shift-institution"
        >
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      </label>
      <Field
        label="Co je potřeba udělat"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        data-testid="shift-title"
      />
      <label className={styles.label}>
        Podrobnosti
        <textarea
          className={styles.textarea}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <Field
        label="Kdy"
        type="datetime-local"
        value={start}
        onChange={(e) => setStart(e.target.value)}
      />
      <Field
        label="Kolik hodin"
        type="number"
        min={1}
        max={24}
        value={hours}
        onChange={(e) => setHours(e.target.value)}
      />
      <ErrorLine error={action.error} />
      <Button
        disabled={action.busy}
        data-testid="shift-create"
        onClick={() =>
          void action.run(async () => {
            if (!title.trim()) throw new Error('Napiš, co je potřeba udělat.');
            await create(
              'volunteerShift',
              {
                title: title.trim(),
                ...(text.trim() ? { text: text.trim() } : {}),
                startsAt: fromLocalInput(start),
                hours: Math.max(1, Math.min(24, Number(hours) || 1)),
              },
              { actingFor: institution || options[0]?.id },
            );
            toast.show('Nabídka práce je venku.');
            setTitle('');
            onDone();
          })
        }
      >
        Nabídnout
      </Button>
    </Card>
  );
}

function Organizing({ shift, onDone }: { shift: RecordItem; onDone: () => void }) {
  const { create } = useRecords();
  const toast = useToast();
  const action = useAction();
  const body = bodyOf<Shift>(shift);
  const org = shift.record.actingFor as string;
  const signups = useRecordList(
    { type: RecordTypes.attendance.type, subject: shift.hash, limit: 100 },
    { watch: [RecordTypes.attendance.type] },
  );
  const confirmations = useRecordList(
    { type: RecordTypes.hoursConfirmation.type, subject: shift.hash, limit: 100 },
    { watch: [RecordTypes.hoursConfirmation.type] },
  );
  const going = new Set<string>();
  for (const item of [...signups.items].reverse()) {
    const a = bodyOf<Attendance>(item);
    if (a.status === 'going') going.add(item.record.author);
    else going.delete(item.record.author);
  }
  const confirmed = new Set(confirmations.items.map((i) => bodyOf<Confirmation>(i).volunteer));
  const names = useNicknames([...going]);
  return (
    <li className={styles.item}>
      <span className={styles.itemText}>
        <strong>{body.title}</strong>
        <span className={styles.meta}>
          {formatWhen(body.startsAt)} · {body.hours} h
        </span>
      </span>
      <ul
        className={styles.list}
        style={{ width: '100%' }}
        aria-label={`Přihlášení: ${body.title}`}
      >
        {going.size === 0 ? <li className={styles.meta}>Nikdo se zatím nepřihlásil.</li> : null}
        {[...going].map((who) => (
          <li key={who} className={styles.item}>
            <span>{nameOf(names, who)}</span>
            {confirmed.has(who) ? (
              <Tag tone="success">potvrzeno</Tag>
            ) : (
              <Button
                size="sm"
                disabled={action.busy}
                data-testid="confirm-hours"
                aria-label={`Potvrdit ${body.hours} h: ${nameOf(names, who)}`}
                onClick={() =>
                  void action.run(async () => {
                    await create(
                      'hoursConfirmation',
                      { shift: shift.hash, volunteer: who, hours: body.hours },
                      { actingFor: org, visibility: 'private', audience: [who] },
                    );
                    toast.show('Hodiny jsou potvrzené. Kredit teď vznikl.');
                    confirmations.reload();
                    onDone();
                  })
                }
              >
                Potvrdit {body.hours} h
              </Button>
            )}
          </li>
        ))}
      </ul>
      <ErrorLine error={action.error ?? signups.error ?? confirmations.error} />
    </li>
  );
}

/** Berounské hodiny: volunteer work, hours confirmed by the organizer, credit and rewards. */
export default function Hours() {
  const { identity } = useIdentity();
  const { create } = useRecords();
  const toast = useToast();
  const action = useAction();
  const mine = useMyInstitutions();
  const shifts = useRecordList(
    { type: RecordTypes.volunteerShift.type, instance: ['beroun', 'kralovy-dvur'], limit: 100 },
    { watch: [RecordTypes.volunteerShift.type] },
  );
  const attendance = useRecordList(
    identity ? { type: RecordTypes.attendance.type, author: identity, limit: 200 } : null,
    { watch: [RecordTypes.attendance.type] },
  );
  const confirmations = useRecordList(
    identity ? { type: RecordTypes.hoursConfirmation.type, limit: 200 } : null,
    { watch: [RecordTypes.hoursConfirmation.type] },
  );
  const redemptions = useRecordList(
    identity ? { type: RecordTypes.rewardRedemption.type, author: identity, limit: 200 } : null,
    { watch: [RecordTypes.rewardRedemption.type] },
  );
  const [card, setCard] = useState<string | null>(null);

  const signedUp = new Set<string>();
  for (const item of [...attendance.items].reverse()) {
    const a = bodyOf<Attendance>(item);
    if (a.status === 'going') signedUp.add(a.event);
    else signedUp.delete(a.event);
  }
  const credit = creditBalance(
    confirmations.items
      .map(bodyOf<Confirmation>)
      .filter((c) => c.volunteer === identity)
      .map((c) => c.hours),
    redemptions.items.map((r) => bodyOf<Redemption>(r).hours),
  );
  const myOrgs = new Set(mine.map((m) => m.institution));

  async function join(shift: RecordItem) {
    const org = shift.record.actingFor as string;
    await create(
      'attendance',
      { event: shift.hash, status: 'going' },
      { visibility: 'private', audience: [org], instance: shift.record.instance },
    );
    attendance.reload();
    toast.show('Hlásíš se. Hodiny ti pořadatel potvrdí po práci.');
  }

  async function redeem(id: string, hours: number) {
    const code = cardCode();
    await create(
      'rewardRedemption',
      { reward: id, hours, cardCode: code },
      { visibility: 'private' },
    );
    setCard(code);
    redemptions.reload();
  }

  return (
    <div className={styles.stack}>
      <p className={styles.lead}>
        Pomož ve městě nebo ve spolku a dostaneš hodiny. Hodina se počítá, až ji potvrdí pořadatel.
        Za hodiny dostaneš odměnu od města.
      </p>

      <Card title="Můj kredit">
        <p data-testid="credit">
          <strong>{credit.balance} h</strong> k dispozici{' '}
          <span className={styles.meta}>
            (potvrzeno {credit.earned} h, vyměněno {credit.spent} h)
          </span>
        </p>
        <ul className={styles.list} aria-label="Odměny">
          {HOURS_REWARDS.map((reward) => (
            <li key={reward.id} className={styles.item}>
              <span className={styles.itemText}>
                <strong>{reward.title}</strong>
                <span className={styles.meta}>{reward.hours} h · odměna je v demu naoko</span>
              </span>
              <Button
                size="sm"
                variant="accent"
                disabled={action.busy || credit.balance < reward.hours}
                data-testid={`reward-${reward.id}`}
                onClick={() => void action.run(() => redeem(reward.id, reward.hours))}
              >
                Vyměnit
              </Button>
            </li>
          ))}
        </ul>
        <ErrorLine error={action.error} />
        {card ? (
          <div className={styles.card} data-testid="reward-card">
            <QrCode text={card} label="Karta odměny" />
            <p className={styles.cardCode}>{card}</p>
            <p className={styles.meta}>Ukaž kartu na místě. Platí jen naoko.</p>
          </div>
        ) : null}
      </Card>

      <Card title="Kdo hledá pomocníky">
        {shifts.items.length === 0 ? <p className={styles.meta}>Zatím nic nehledá.</p> : null}
        <ul className={styles.list} data-testid="shift-list">
          {shifts.items.map((item) => {
            const body = bodyOf<Shift>(item);
            return (
              <li key={item.hash} className={styles.item}>
                <span className={styles.itemText}>
                  <strong>{body.title}</strong>
                  <span className={styles.meta}>
                    {formatWhen(body.startsAt)} · {body.hours} h · {item.instanceName}
                  </span>
                  {body.text ? <span>{body.text}</span> : null}
                </span>
                {signedUp.has(item.hash) ? (
                  <Tag tone="success">přihlášený</Tag>
                ) : (
                  <Button
                    size="sm"
                    disabled={action.busy}
                    aria-label={`Hlásím se: ${body.title}`}
                    onClick={() => void action.run(() => join(item))}
                  >
                    Hlásím se
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      </Card>

      {mine.length ? (
        <Card title="Potvrzení hodin (pořadatel)">
          <ul className={styles.list} data-testid="organizing">
            {shifts.items
              .filter((i) => i.record.actingFor && myOrgs.has(i.record.actingFor))
              .map((item) => (
                <Organizing key={item.hash} shift={item} onDone={() => confirmations.reload()} />
              ))}
          </ul>
        </Card>
      ) : null}
      <NewShift onDone={() => shifts.reload()} />
    </div>
  );
}
