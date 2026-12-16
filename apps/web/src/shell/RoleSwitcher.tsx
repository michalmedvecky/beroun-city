import { BottomSheet, IconButton } from '@beroun/ui';
import { useState } from 'react';
import { useDemoState } from '../demo/DemoState';
import { ALL_ROLES, roleById } from '../demo/roles';
import styles from './Switchers.module.css';

/** Place for the role switcher. The characters themselves come from package 03. */
export function RoleSwitcher() {
  const { roleId, setRoleId } = useDemoState();
  const [open, setOpen] = useState(false);
  const current = roleById(roleId);
  return (
    <>
      <IconButton
        label={`Role: ${current.label}. Změnit.`}
        icon={current.icon}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        data-testid="role-switcher"
      />
      <BottomSheet open={open} onClose={() => setOpen(false)} title="Za koho hraješ">
        <ul className={styles.options}>
          {ALL_ROLES.map((role) => (
            <li key={role.id}>
              <button
                type="button"
                className={styles.option}
                aria-pressed={role.id === roleId}
                onClick={() => {
                  setRoleId(role.id);
                  setOpen(false);
                }}
              >
                <span className={styles.optionIcon} aria-hidden="true">
                  {role.icon}
                </span>
                <span className={styles.optionText}>
                  <strong>{role.label}</strong>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className={styles.note}>
          Zatím jen popisky. Skutečné postavy s vlastní identitou přidá balík identity.
        </p>
      </BottomSheet>
    </>
  );
}
