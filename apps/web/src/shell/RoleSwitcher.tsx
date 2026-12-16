import { BottomSheet, IconButton, Tag } from '@beroun/ui';
import { useState } from 'react';
import { Link } from 'react-router';
import { useDemoState } from '../demo/DemoState';
import { TIER_LABELS } from '../demo/audience';
import { ALL_ROLES, roleById } from '../demo/roles';
import { useIdentity } from '../identity/useIdentity';
import styles from './Switchers.module.css';

/**
 * The role switcher: your own identity and ready-made characters. One tap
 * switches the identity that signs, with its tier and memberships. Your own
 * identity stays in this browser and is there when you switch back.
 */
export function RoleSwitcher() {
  const { roleId, setRoleId } = useDemoState();
  const identity = useIdentity();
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
                data-testid={`role-${role.id}`}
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
                  {role.about ? <span className={styles.optionNote}>{role.about}</span> : null}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className={styles.note} data-testid="role-current">
          Teď: <strong>{identity.nickname ?? current.label}</strong>{' '}
          <Tag tone={identity.tier === 'anonymous' ? 'neutral' : 'success'}>
            {TIER_LABELS[identity.tier]}
          </Tag>
        </p>
        <p className={styles.note}>
          Každá postava je skutečná identita s vlastním klíčem v tomhle prohlížeči. Tu svou
          neztratíš, když se přepneš.{' '}
          <Link to="/app/identita" onClick={() => setOpen(false)}>
            Profil a ověření
          </Link>
        </p>
      </BottomSheet>
    </>
  );
}
