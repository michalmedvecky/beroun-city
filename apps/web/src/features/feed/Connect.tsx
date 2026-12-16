import { BottomSheet, Button, Field, useToast } from '@beroun/ui';
import { useState } from 'react';
import { useRecords } from '../../records/useRecords';
import styles from './feed.module.css';

const KEY = 'beroun.deni.connected';

const SAMPLES = [
  'Ranní mlha nad Berounkou a první káva u mostu. #brana #beroun',
  'Dnes jsme zkoušeli novou trasu na kole kolem Hýskova. Doporučuju! #brana',
  'Hradby za soumraku, pořád mě to baví fotit. #brana #beroun',
];

function readHandle(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/**
 * "Propojit účet" is pretended: nothing leaves the phone and no network is
 * asked. The button below creates the post that a real connector would take
 * over, with the origin stated.
 */
export function ConnectSheet({
  open,
  onClose,
  canWrite,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  canWrite: boolean;
  onCreated: () => void;
}) {
  const toast = useToast();
  const { create } = useRecords();
  const [handle, setHandle] = useState<string | null>(readHandle);
  const [draft, setDraft] = useState('@moje_brana');
  const [count, setCount] = useState(0);
  const [busy, setBusy] = useState(false);

  function connect() {
    const value = draft.trim() || '@moje_brana';
    try {
      localStorage.setItem(KEY, value);
    } catch {
      // Stays only in this session.
    }
    setHandle(value);
  }
  function disconnect() {
    try {
      localStorage.removeItem(KEY);
    } catch {
      // Nothing to remove.
    }
    setHandle(null);
  }
  async function take() {
    setBusy(true);
    try {
      await create('post', {
        text: SAMPLES[count % SAMPLES.length] as string,
        tags: ['brana'],
        origin: {
          name: `Instagram ${handle ?? ''} (naoko)`.trim(),
          url: 'https://example.org/instagram-ukazka',
        },
      });
      setCount((n) => n + 1);
      toast.show('Příspěvek je převzatý. Najdeš ho ve feedu s původem.');
      onCreated();
      onClose();
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'Převzetí se nepovedlo.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <BottomSheet open={open} onClose={onClose} title="Propojit účet z jiné sítě" testId="connect">
      <p className={styles.lockNote}>
        Je to naoko. Nikam se nepřihlašuješ a Instagram o ničem neví. Ukazujeme jen, jak by to
        fungovalo.
      </p>
      {handle === null ? (
        <>
          <Field
            label="Jméno účtu (vymyšlené)"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            hint="V ostrém provozu bys tu potvrdil(a) přihlášení u Instagramu."
            data-testid="connect-handle"
          />
          <Button variant="accent" block onClick={connect} data-testid="connect-go">
            Propojit naoko
          </Button>
        </>
      ) : (
        <>
          <p data-testid="connect-state">
            Propojeno s Instagramem (naoko) jako <strong>{handle}</strong>. Příspěvky se značkou{' '}
            <strong>#brana</strong> by se převzaly samy, vždy s uvedením původu.
          </p>
          <Button
            variant="accent"
            block
            onClick={() => void take()}
            disabled={busy || !canWrite}
            data-testid="connect-take"
          >
            Převzít příspěvek s #brana (ukázka)
          </Button>
          {!canWrite ? (
            <p className={styles.small}>Anonymní identita nemůže psát. Nejdřív se ověř.</p>
          ) : null}
          <Button variant="ghost" block onClick={disconnect}>
            Odpojit
          </Button>
        </>
      )}
    </BottomSheet>
  );
}
