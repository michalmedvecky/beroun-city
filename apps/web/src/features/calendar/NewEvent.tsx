import { Button, Field, useToast } from '@beroun/ui';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useRecords } from '../../records/useRecords';
import {
  Back,
  ErrorLine,
  fromLocalInput,
  styles,
  toLocalInput,
  useAction,
  useInstitutions,
  useMyInstitutions,
} from '../clubs/shared';

const AUDIENCES = ['děti', 'rodiny', 'senioři'];

/** A verified person, a club or an institution creates an event. */
export default function NewEvent() {
  const { create, instance } = useRecords();
  const navigate = useNavigate();
  const toast = useToast();
  const action = useAction();
  const mine = useMyInstitutions();
  const institutions = useInstitutions(instance);
  const options = mine
    .map((m) => ({
      id: m.institution,
      name: institutions.find((i) => i.id === m.institution)?.name,
    }))
    .filter((o): o is { id: string; name: string } => !!o.name);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [place, setPlace] = useState('');
  const [start, setStart] = useState(() => toLocalInput(new Date(Date.now() + 2 * 86_400_000)));
  const [end, setEnd] = useState('');
  const [who, setWho] = useState<string[]>([]);
  const [actingFor, setActingFor] = useState('');

  async function submit() {
    if (!title.trim()) throw new Error('Napiš, jak se akce jmenuje.');
    if (end && Date.parse(end) < Date.parse(start))
      throw new Error('Akce nemůže skončit dřív, než začne.');
    const item = await create(
      'event',
      {
        title: title.trim(),
        ...(text.trim() ? { text: text.trim() } : {}),
        startsAt: fromLocalInput(start),
        ...(end ? { endsAt: fromLocalInput(end) } : {}),
        ...(place.trim() ? { place: { name: place.trim() } } : {}),
        ...(who.length ? { audience: who } : {}),
      },
      actingFor ? { actingFor } : {},
    );
    toast.show('Akce je v kalendáři. Otevři rentgen.');
    navigate(`/app/kalendar/akce/${item.hash}`);
  }

  return (
    <div className={styles.stack}>
      <Back to="/app/kalendar">Kalendář</Back>
      <h1 className={styles.title}>Vytvořit akci</h1>
      <Field
        label="Název"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        data-testid="event-title"
      />
      <label className={styles.label}>
        Popis
        <textarea
          className={styles.textarea}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <Field label="Místo" value={place} onChange={(e) => setPlace(e.target.value)} />
      <Field
        label="Začátek"
        type="datetime-local"
        value={start}
        onChange={(e) => setStart(e.target.value)}
        data-testid="event-start"
      />
      <Field
        label="Konec (nepovinné)"
        type="datetime-local"
        value={end}
        onChange={(e) => setEnd(e.target.value)}
      />
      <fieldset className={styles.stack}>
        <legend className={styles.label}>Pro koho</legend>
        {AUDIENCES.map((a) => (
          <label key={a} className={styles.row}>
            <input
              type="checkbox"
              checked={who.includes(a)}
              onChange={(e) => setWho(e.target.checked ? [...who, a] : who.filter((x) => x !== a))}
            />
            {a}
          </label>
        ))}
      </fieldset>
      {options.length ? (
        <label className={styles.label}>
          Za koho
          <select
            className={styles.select}
            value={actingFor}
            onChange={(e) => setActingFor(e.target.value)}
          >
            <option value="">Za sebe</option>
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <ErrorLine error={action.error} />
      <Button
        variant="accent"
        disabled={action.busy}
        onClick={() => void action.run(submit)}
        data-testid="event-create"
      >
        Vytvořit akci
      </Button>
    </div>
  );
}
