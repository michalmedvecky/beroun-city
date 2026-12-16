import { RecordTypes } from '@beroun/records';
import { BottomSheet, Button, Card, Field, Switch, Tag, useToast } from '@beroun/ui';
import { useState } from 'react';
import { useLiveRecords, useRecords } from '../../records/useRecords';
import styles from './ExampleScreen.module.css';

/**
 * Example feature: shows the base components and the whole path of a record.
 * A model for other packages: `useRecords().create` signs and sends,
 * `useLiveRecords` reads and follows live changes.
 */
export default function ExampleScreen() {
  const toast = useToast();
  const { create, instance } = useRecords();
  const notes = useLiveRecords({ type: RecordTypes.note.type, instance, limit: 10 });
  const [text, setText] = useState('Ahoj, Berouně!');
  const [loud, setLoud] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  async function createExample() {
    setBusy(true);
    try {
      await create('note', { text: loud ? text.toUpperCase() : text });
      toast.show('Záznam je podepsaný a odeslaný. Otevři rentgen.');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'Odeslání se nepovedlo.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.stack}>
      <h1 className={styles.title}>Ukázka</h1>
      <p className={styles.lead}>
        Tahle obrazovka jen předvádí základní kousky. Skutečné služby přinesou další balíky.
      </p>

      <Card title="Vytvoř něco">
        <Field
          label="Text ukázky"
          value={text}
          onChange={(event) => setText(event.target.value)}
          hint="Podepíše se klíčem tohoto zařízení a uvidí ho všichni v demu. Zmizí za den."
        />
        <Switch label="Velkými písmeny" checked={loud} onChange={setLoud} />
        <Button variant="accent" block onClick={createExample} disabled={busy || !text.trim()}>
          Vytvořit ukázkový záznam
        </Button>
      </Card>

      <Card title="Živě z dema">
        {notes.error ? <p className={styles.lead}>{notes.error}</p> : null}
        {notes.items.length === 0 ? (
          <p className={styles.lead}>Zatím tu nic není. Vytvoř první záznam.</p>
        ) : (
          <ul className={styles.list} data-testid="live-notes" aria-live="polite">
            {notes.items.map((item) => (
              <li key={item.hash}>
                <span>{(item.record.body as { text: string }).text}</span>{' '}
                <span className={styles.meta}>
                  {item.instanceName} · {new Date(item.receivedAt).toLocaleTimeString('cs-CZ')}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Štítky">
        <div className={styles.row}>
          <Tag>obyčejný</Tag>
          <Tag tone="success">ověřeno</Tag>
          <Tag tone="warn">naoko</Tag>
          <Tag tone="accent">nové</Tag>
        </div>
      </Card>

      <Card title="Tlačítka">
        <div className={styles.row}>
          <Button>Hlavní</Button>
          <Button variant="accent">Důležité</Button>
          <Button variant="outline">Vedlejší</Button>
          <Button variant="ghost" size="sm">
            Malé
          </Button>
          <Button disabled>Nejde</Button>
        </div>
      </Card>

      <Card title="Spodní list a oznámení">
        <div className={styles.row}>
          <Button variant="outline" onClick={() => setSheetOpen(true)}>
            Otevřít spodní list
          </Button>
          <Button variant="outline" onClick={() => toast.show('Tohle je oznámení.')}>
            Ukázat oznámení
          </Button>
        </div>
      </Card>

      <BottomSheet open={sheetOpen} onClose={() => setSheetOpen(false)} title="Spodní list">
        <p>Spodní list se zavře tlačítkem, klávesou Esc nebo klepnutím vedle.</p>
        <Button block onClick={() => setSheetOpen(false)}>
          Rozumím
        </Button>
      </BottomSheet>
    </div>
  );
}
