import { Button, Card, Tag } from '@beroun/ui';
import { useState } from 'react';
import styles from './identity.module.css';

export type BankMethod = 'bank' | 'stateId';

const PROVIDERS: { id: string; method: BankMethod; name: string; note: string }[] = [
  {
    id: 'berounka',
    method: 'bank',
    name: 'Ukázková banka Berounka',
    note: 'kulisa, žádná skutečná banka',
  },
  {
    id: 'sporitelna',
    method: 'bank',
    name: 'Ukázková spořitelna',
    note: 'kulisa, žádná skutečná banka',
  },
  {
    id: 'stat',
    method: 'stateId',
    name: 'Státní identita (ukázka)',
    note: 'kulisa, žádný skutečný stát',
  },
];

type Step = 'pick' | 'redirect' | 'consent';

/**
 * A believable walk through a bank or state identity: choose, redirect, consent,
 * return. Nothing here talks to a bank. `onApproved` is called on return.
 */
export function FakeBank({
  purpose,
  onApproved,
  busy,
}: {
  /** What the bank is asked for, in words: "ověřit tě" or "poznat tě při obnově". */
  purpose: string;
  onApproved: (method: BankMethod) => void;
  busy?: boolean;
}) {
  const [step, setStep] = useState<Step>('pick');
  const [provider, setProvider] = useState(PROVIDERS[0]);

  if (step === 'pick') {
    return (
      <Card title="1. Vyber banku nebo státní identitu">
        <p className={styles.meta}>
          Banky a stát jsou tu naoko. V ostrém provozu bys vybral(a) svoji banku nebo Identitu
          občana a přesměrovalo by tě to k ní.
        </p>
        <ul className={styles.list}>
          {PROVIDERS.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className={styles.choice}
                aria-pressed={provider?.id === p.id}
                onClick={() => setProvider(p)}
              >
                <span className={styles.itemText}>
                  <strong>{p.name}</strong>
                  <span className={styles.meta}>{p.note}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <Button variant="accent" block onClick={() => setStep('redirect')}>
          Pokračovat do {provider?.name}
        </Button>
      </Card>
    );
  }

  if (step === 'redirect') {
    return (
      <div className={styles.bank} data-testid="fake-bank">
        <Tag tone="warn">naoko</Tag>
        <h2>{provider?.name}</h2>
        <p className={styles.meta}>
          Tohle je kulisa přihlašovací stránky. Nezadávej žádné skutečné údaje, nic se neodesílá.
        </p>
        <p>Brána chce {purpose}. Poskytneš jen to, že jsi to ty, stupeň a věkovou skupinu.</p>
        <Button variant="accent" block onClick={() => setStep('consent')}>
          Přihlásit se (naoko)
        </Button>
      </div>
    );
  }

  return (
    <div className={styles.bank} data-testid="fake-bank-consent">
      <Tag tone="warn">naoko</Tag>
      <h2>Souhlas</h2>
      <p>Jméno ani datum narození se nepředá. Předá se jen potvrzení, že jsi ověřený(á).</p>
      <Button
        variant="accent"
        block
        disabled={busy}
        onClick={() => provider && onApproved(provider.method)}
      >
        Souhlasím a vracím se do Brány
      </Button>
    </div>
  );
}
