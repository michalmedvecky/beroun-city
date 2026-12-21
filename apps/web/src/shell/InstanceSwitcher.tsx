import { BottomSheet, Icon } from '@beroun/ui';
import { useState } from 'react';
import { useDemoState } from '../demo/DemoState';
import { INSTANCES, instanceById } from '../demo/instances';
import styles from './Switchers.module.css';

/** Beroun or Králův Dvůr. Only client state until package 02 adds real instances. */
export function InstanceSwitcher() {
  const { instance, setInstance } = useDemoState();
  const [open, setOpen] = useState(false);
  const current = instanceById(instance);
  return (
    <>
      <button
        type="button"
        className={styles.pill}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={`Instance: ${current.name}. Změnit.`}
        data-testid="instance-switcher"
      >
        <Icon name="pin" />
        {current.name}
      </button>
      <BottomSheet open={open} onClose={() => setOpen(false)} title="Kde jsi">
        <ul className={styles.options}>
          {INSTANCES.map((option) => (
            <li key={option.id}>
              <button
                type="button"
                className={styles.option}
                aria-pressed={option.id === instance}
                onClick={() => {
                  setInstance(option.id);
                  setOpen(false);
                }}
              >
                <span className={styles.optionIcon} aria-hidden="true">
                  <Icon name="pin" />
                </span>
                <span className={styles.optionText}>
                  <strong>{option.name}</strong>
                  <span className={styles.optionNote}>{option.note}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className={styles.note}>
          V demu se zatím mění jen popisek. Data a federaci obou měst přinesou další balíky.
        </p>
      </BottomSheet>
    </>
  );
}
