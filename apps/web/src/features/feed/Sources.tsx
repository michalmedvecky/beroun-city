import { RecordTypes, type BodyOf } from '@beroun/records';
import { BottomSheet, Switch, useToast } from '@beroun/ui';
import { useEffect, useState } from 'react';
import { identityCall, type ChildView } from '../../identity/api';
import { identityStore } from '../../identity/store';
import { useIdentity } from '../../identity/useIdentity';
import { recordsClient } from '../../records/client';
import { useRecords } from '../../records/useRecords';
import { SOURCE_IDS, SOURCE_LABELS, toggleSource, type Recipe } from './compose';
import styles from './feed.module.css';

export function SourcesSheet({
  open,
  onClose,
  recipe,
  locked,
  isChild,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  recipe: Recipe;
  locked: boolean;
  isChild: boolean;
  onChange: (recipe: Recipe) => void;
}) {
  const disabled = locked;
  return (
    <BottomSheet open={open} onClose={onClose} title="Od koho chci příspěvky" testId="sources">
      {locked ? (
        <p className={styles.lockNote} data-testid="recipe-locked">
          Tohle nastavení ti zamkl rodič. Můžeš se podívat, ale změnit ho nejde.
        </p>
      ) : null}
      {isChild && !locked ? (
        <p className={styles.small}>Rodič ti zatím nic nezamkl, nastavení si můžeš měnit.</p>
      ) : null}
      <ul className={styles.sourceList}>
        {SOURCE_IDS.map((id) => (
          <li key={id}>
            <Switch
              label={
                <span>
                  {SOURCE_LABELS[id].title}
                  <span className={styles.small}> · {SOURCE_LABELS[id].hint}</span>
                </span>
              }
              checked={recipe.sources.includes(id)}
              disabled={disabled}
              onChange={(on) => onChange(toggleSource(recipe, id, on))}
            />
          </li>
        ))}
      </ul>
      <fieldset className={styles.segmented}>
        <legend className={styles.label}>Řazení</legend>
        <label>
          <input
            type="radio"
            name="order"
            checked={recipe.order === 'newest'}
            disabled={disabled}
            onChange={() => onChange({ ...recipe, order: 'newest' })}
          />
          <span>Od nejnovějšího</span>
        </label>
        <label>
          <input
            type="radio"
            name="order"
            checked={recipe.order === 'endingSoon'}
            disabled={disabled}
            onChange={() => onChange({ ...recipe, order: 'endingSoon' })}
          />
          <span>Co končí nejdřív</span>
        </label>
      </fieldset>
      <p className={styles.small} data-testid="recipe-note">
        Tohle nastavení je „recept“. Je to veřejný záznam, který podepisuješ ty. Feed se podle něj
        skládá až ve tvém telefonu.
      </p>
      <ParentPanel />
    </BottomSheet>
  );
}

/** For a parent: should labelled posts be hidden from the child completely? */
function ParentPanel() {
  const identity = useIdentity();
  const toast = useToast();
  const { create } = useRecords();
  const [children, setChildren] = useState<
    { child: ChildView; settings: BodyOf<'guardianSettings'> | null }[]
  >([]);

  useEffect(() => {
    if (identity.status !== 'ready' || !identity.identity) return;
    let active = true;
    identityStore
      .current()
      .then((who) =>
        identityCall<{ children: ChildView[] }>(
          who,
          'GET',
          `/children?instance=${encodeURIComponent(identity.instance)}`,
        ),
      )
      .then(async (res) =>
        Promise.all(
          res.children.map(async (child) => {
            const page = await recordsClient.query({
              type: RecordTypes.guardianSettings.type,
              subject: child.identity,
              limit: 1,
            });
            return {
              child,
              settings:
                (page.items[0]?.record.body as BodyOf<'guardianSettings'> | undefined) ?? null,
            };
          }),
        ),
      )
      .then((list) => active && setChildren(list))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [identity.identity, identity.instance, identity.status]);

  if (children.length === 0) return null;
  return (
    <section aria-label="Nastavení pro dítě" className={styles.parentPanel}>
      <h3>Pro tvoje děti</h3>
      <p className={styles.small}>
        Recept dítěte nastavíš a zamkneš v „Já a ověření“. Tady rozhodneš, co se stane s příspěvky,
        které označil moderátor.
      </p>
      {children.map(({ child, settings }) => (
        <Switch
          key={child.identity}
          label={`${child.nickname ?? 'Dítě'}: označené příspěvky schovat úplně`}
          checked={settings?.hideLabeled !== false}
          onChange={(on) => {
            const base = settings ?? {
              child: child.identity,
              approveFriends: true,
              allowOfferReactions: false,
              approvedFriends: [],
            };
            void create(
              'guardianSettings',
              { ...base, hideLabeled: on },
              { visibility: 'private', audience: [child.identity] },
            )
              .then((item) => {
                setChildren((list) =>
                  list.map((entry) =>
                    entry.child.identity === child.identity
                      ? { ...entry, settings: item.record.body as BodyOf<'guardianSettings'> }
                      : entry,
                  ),
                );
                toast.show(
                  on ? 'Označené příspěvky se dítěti schovají.' : 'Dítě uvidí upozornění.',
                );
              })
              .catch((error: unknown) =>
                toast.show(error instanceof Error ? error.message : 'Nepovedlo se uložit.'),
              );
          }}
        />
      ))}
    </section>
  );
}
