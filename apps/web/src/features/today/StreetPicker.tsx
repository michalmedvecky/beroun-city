import { Button, Field } from '@beroun/ui';
import { useState } from 'react';
import { useStreetChoices } from './data';
import { useStreet } from './storage';
import styles from './Today.module.css';

/** Choose "Moje ulice". The choice stays in this device. */
export function StreetPicker({ onDone }: { onDone?: () => void }) {
  const [street, setStreet] = useStreet();
  const [query, setQuery] = useState('');
  const choices = useStreetChoices(query);

  return (
    <div className={styles.stack}>
      <Field
        label="Najdi svoji ulici"
        value={query}
        autoComplete="off"
        onChange={(event) => setQuery(event.target.value)}
        hint={
          choices.fromRegister
            ? 'Začni psát, hledá se v registru adres.'
            : 'Registr adres není načtený, nabízím ukázkový seznam ulic.'
        }
      />
      <ul className={styles.choices} aria-label="Ulice">
        {choices.streets.slice(0, 12).map((name) => (
          <li key={name}>
            <Button
              variant={name === street ? 'primary' : 'outline'}
              size="sm"
              aria-pressed={name === street}
              onClick={() => {
                setStreet(name);
                onDone?.();
              }}
            >
              {name}
            </Button>
          </li>
        ))}
      </ul>
      {choices.source ? (
        <p className={styles.source}>
          Zdroj:{' '}
          <a href={choices.source.url} target="_blank" rel="noreferrer noopener">
            {choices.source.name}
          </a>
          {choices.source.license ? `, ${choices.source.license}` : ''}
        </p>
      ) : null}
      <p className={styles.source}>
        Ulice se uloží jen v tomhle zařízení. Nikdo jiný ji neuvidí a na server nejde.
      </p>
      {street ? (
        <Button variant="ghost" size="sm" onClick={() => setStreet(null)}>
          Zapomenout ulici
        </Button>
      ) : null}
    </div>
  );
}
