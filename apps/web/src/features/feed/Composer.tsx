import { BottomSheet, Button, Field, Switch, useToast } from '@beroun/ui';
import { useState } from 'react';
import { useRecords } from '../../records/useRecords';
import styles from './feed.module.css';
import { uploadMedia, type MediaRef } from './media';

export interface WriteAs {
  id: string;
  name: string;
}

type Kind = 'post' | 'story';
type Expiry = '1' | '7' | '30' | '90' | '365' | 'afterEvent';

const EXPIRY_LABELS: Record<Exclude<Expiry, 'afterEvent'>, string> = {
  '1': 'za 1 den',
  '7': 'za týden',
  '30': 'za měsíc',
  '90': 'za 3 měsíce',
  '365': 'za rok',
};

const DAY_MS = 86_400_000;

export function extractTags(text: string): string[] {
  const found = text.match(/#[\p{L}\p{N}_]{1,49}/gu) ?? [];
  return [...new Set(found.map((tag) => tag.slice(1)))].slice(0, 10);
}

/** End of the day after the event, local time, as ISO. */
export function dayAfter(date: string): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d + 1, 23, 59, 0).toISOString();
}

export function Composer({
  open,
  onClose,
  writeAs,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  writeAs: WriteAs[];
  onCreated: () => void;
}) {
  const toast = useToast();
  const { create } = useRecords();
  const [kind, setKind] = useState<Kind>('post');
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [alt, setAlt] = useState('');
  const [place, setPlace] = useState('general');
  const [eventDate, setEventDate] = useState('');
  const [expiry, setExpiry] = useState<Expiry>('90');
  const [friendsOnly, setFriendsOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const isEvent = kind === 'post' && place === 'event';
  const effectiveExpiry: Expiry = isEvent && expiry === '90' && eventDate ? 'afterEvent' : expiry;

  function reset() {
    setText('');
    setFile(null);
    setAlt('');
    setPlace('general');
    setEventDate('');
    setExpiry('90');
    setFriendsOnly(false);
    setKind('post');
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!text.trim() && !file) {
      toast.show('Napiš text nebo přidej fotku.');
      return;
    }
    if (isEvent && !eventDate) {
      toast.show('Napiš, kdy se akce koná.');
      return;
    }
    setBusy(true);
    try {
      let media: MediaRef | undefined;
      if (file) media = await uploadMedia(file, alt);
      const org = place.startsWith('org:')
        ? writeAs.find((w) => `org:${w.id}` === place)
        : undefined;
      if (kind === 'story') {
        await create(
          'story',
          { ...(text.trim() ? { text: text.trim() } : {}), ...(media ? { media } : {}) },
          org ? { actingFor: org.id } : {},
        );
      } else {
        const tags = extractTags(text);
        if (isEvent && !tags.includes('akce')) tags.unshift('akce');
        const context = isEvent
          ? `Akce ${new Date(`${eventDate}T12:00`).toLocaleDateString('cs-CZ', { day: 'numeric', month: 'numeric' })}`
          : org?.name;
        const expiresAt =
          effectiveExpiry === 'afterEvent'
            ? dayAfter(eventDate)
            : new Date(Date.now() + Number(effectiveExpiry) * DAY_MS).toISOString();
        await create(
          'post',
          {
            text: text.trim(),
            ...(media ? { media: [media] } : {}),
            ...(tags.length ? { tags: tags.slice(0, 10) } : {}),
            ...(friendsOnly ? { friendsOnly: true } : {}),
            ...(context ? { context } : {}),
          },
          { expiresAt, ...(org ? { actingFor: org.id } : {}) },
        );
      }
      toast.show(kind === 'story' ? 'Příběh je venku.' : 'Příspěvek je venku.');
      reset();
      onCreated();
      onClose();
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'Odeslání se nepovedlo.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <BottomSheet open={open} onClose={onClose} title="Nový příspěvek" testId="composer">
      <form className={styles.form} onSubmit={(event) => void submit(event)}>
        <fieldset className={styles.segmented}>
          <legend className={styles.label}>Co to bude</legend>
          <label>
            <input
              type="radio"
              name="kind"
              checked={kind === 'post'}
              onChange={() => setKind('post')}
            />
            <span>Příspěvek</span>
          </label>
          <label>
            <input
              type="radio"
              name="kind"
              checked={kind === 'story'}
              onChange={() => setKind('story')}
            />
            <span>Příběh na 24 hodin</span>
          </label>
        </fieldset>

        <label className={styles.label}>
          Co chceš říct?
          <textarea
            className={styles.textarea}
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={4}
            maxLength={kind === 'story' ? 500 : 3000}
            data-testid="composer-text"
          />
        </label>

        <label className={styles.label}>
          Fotka nebo krátké video
          <input
            className={styles.file}
            type="file"
            accept="image/*,video/mp4,video/webm,video/quicktime"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            data-testid="composer-file"
          />
        </label>
        {file ? (
          <Field
            label="Popis pro lidi, kteří nevidí"
            value={alt}
            onChange={(event) => setAlt(event.target.value)}
            maxLength={500}
            hint="Jednou větou, co je na fotce."
          />
        ) : null}

        <label className={styles.label}>
          Kam to patří
          <select
            className={styles.select}
            value={place}
            onChange={(event) => setPlace(event.target.value)}
            disabled={kind === 'story' && writeAs.length === 0}
            data-testid="composer-place"
          >
            <option value="general">Jen tak, mezi lidi</option>
            {kind === 'post' ? <option value="event">Akce</option> : null}
            {writeAs.map((w) => (
              <option key={w.id} value={`org:${w.id}`}>
                {w.name}
              </option>
            ))}
          </select>
        </label>
        {isEvent ? (
          <Field
            label="Kdy se akce koná"
            type="date"
            value={eventDate}
            onChange={(event) => setEventDate(event.target.value)}
            hint="Příspěvek zmizí den po akci."
            data-testid="composer-event-date"
          />
        ) : null}

        {kind === 'post' ? (
          <label className={styles.label}>
            Kdy má zmizet
            <select
              className={styles.select}
              value={effectiveExpiry}
              onChange={(event) => setExpiry(event.target.value as Expiry)}
              data-testid="composer-expiry"
            >
              {isEvent && eventDate ? <option value="afterEvent">den po akci</option> : null}
              {(Object.keys(EXPIRY_LABELS) as (keyof typeof EXPIRY_LABELS)[]).map((key) => (
                <option key={key} value={key}>
                  {EXPIRY_LABELS[key]}
                  {key === '90' && !(isEvent && eventDate) ? ' (výchozí)' : ''}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className={styles.small}>Příběh zmizí za 24 hodin. Delší nejde.</p>
        )}

        {kind === 'post' ? (
          <>
            <Switch label="Jen pro kámoše" checked={friendsOnly} onChange={setFriendsOnly} />
            <p className={styles.small} data-testid="friends-only-note">
              „Jen pro kámoše“ je filtr, ne soukromí. Příspěvek se ukáže jen kámošům, ale je to
              pořád veřejný záznam a server ho vidí. Co má zůstat mezi vámi, pošli zprávou.
            </p>
          </>
        ) : null}

        <Button type="submit" variant="accent" block disabled={busy} data-testid="composer-submit">
          {busy ? 'Odesílám…' : 'Zveřejnit'}
        </Button>
      </form>
    </BottomSheet>
  );
}
