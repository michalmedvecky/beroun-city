import { Button, DemoBanner, Field, XRayButton, XRayPanel, XRayProvider } from '@beroun/ui';
import { useState, type FormEvent } from 'react';
import { entryXRay } from '../xray/surfaces';
import { submitCode } from './accessClient';
import styles from './EntryPage.module.css';

export interface EntryPageProps {
  initialMessage?: string | undefined;
  onEntered: () => void;
}

/** The only page visible without the access code. */
export function EntryPage({ initialMessage, onEntered }: EntryPageProps) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | undefined>(initialMessage);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!code.trim()) {
      setError('Napiš kód z pozvánky.');
      return;
    }
    setBusy(true);
    const result = await submitCode(code);
    setBusy(false);
    if (result === 'granted') onEntered();
    else if (result === 'wrong') setError('Tenhle kód nesedí. Zkus to znovu.');
    else setError('Server teď neodpovídá. Zkus to za chvilku.');
  }

  return (
    <XRayProvider fallback={entryXRay}>
      <div className={styles.page}>
        <DemoBanner />
        <main className={styles.main}>
          <img className={styles.logo} src="/icons/icon.svg" alt="" />
          <h1 className={styles.title}>Brána</h1>
          <p className={styles.lead}>
            Uzavřené demo městské platformy pro Beroun. Jen pro pozvané.
          </p>
          <form className={styles.form} onSubmit={onSubmit} noValidate>
            <Field
              label="Přístupový kód"
              name="code"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              value={code}
              onChange={(event) => {
                setCode(event.target.value);
                setError(undefined);
              }}
              hint="Najdeš ho v pozvánce nebo v QR kódu na plátně."
              error={error}
            />
            <Button type="submit" variant="accent" block disabled={busy}>
              {busy ? 'Ověřuju…' : 'Vstoupit'}
            </Button>
          </form>
          <p className={styles.small}>
            Neoficiální demo. Není to web ani aplikace města Beroun a nic tu není doopravdy úřední.
          </p>
          <XRayButton className={styles.xray} />
        </main>
      </div>
      <XRayPanel />
    </XRayProvider>
  );
}
