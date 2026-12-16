import { BottomSheet, Button, Card, Field, Switch, Tag, useToast, useXRayReport } from '@beroun/ui';
import { useState } from 'react';
import { useDemoState } from '../../demo/DemoState';
import { instanceById } from '../../demo/instances';
import { roleById } from '../../demo/roles';
import styles from './ExampleScreen.module.css';

/** Example feature: shows the base components and hands an object to the x-ray. */
export default function ExampleScreen() {
  const { instance, roleId } = useDemoState();
  const toast = useToast();
  const reportToXRay = useXRayReport();
  const [text, setText] = useState('Ahoj, Berouně!');
  const [loud, setLoud] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  function createExample() {
    const now = new Date();
    reportToXRay({
      action: 'created',
      type: 'demo.example',
      record: {
        type: 'demo.example',
        instance: instanceById(instance).name,
        author: roleById(roleId).label,
        createdAt: now.toISOString(),
        expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(),
        visibility: 'public',
        body: { text: loud ? text.toUpperCase() : text },
        signature: null,
      },
    });
    toast.show('Ukázkový záznam je hotový. Otevři rentgen.');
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
          hint="Nikam se neodešle."
        />
        <Switch label="Velkými písmeny" checked={loud} onChange={setLoud} />
        <Button variant="accent" block onClick={createExample}>
          Vytvořit ukázkový záznam
        </Button>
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
