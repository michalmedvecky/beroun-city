import { CodeError, generateDeviceKey, signerFromKeyPair, verifySignedCode } from '@beroun/records';
import { loadDeviceKey, toClientIdentity } from '@beroun/records/client';
import { Button, Card, Tag, useToast } from '@beroun/ui';
import { useEffect, useRef, useState } from 'react';
import { CODE_KINDS, makeCode, type LinkCodeData } from '../../identity/codes';
import { PENDING_SLOT, identityStore, resetSlot } from '../../identity/store';
import { useIdentity } from '../../identity/useIdentity';
import { useRecords } from '../../records/useRecords';
import { Back, CodeInput, ErrorLine, ShownCode, useAction } from './components';
import styles from './identity.module.css';

function shortKey(key: string): string {
  return `…${key.slice(-8)}`;
}

function LinkThisDevice() {
  const action = useAction();
  const toast = useToast();
  const [started, setStarted] = useState(false);
  const signer = useRef<Awaited<ReturnType<typeof toClientIdentity>>['signer'] | null>(null);

  useEffect(() => {
    if (!started) return;
    let active = true;
    const timer = setInterval(() => {
      const key = signer.current?.key;
      if (!key) return;
      void fetch(`/api/identity/by-key/${encodeURIComponent(key)}`, { credentials: 'same-origin' })
        .then(async (res) => {
          if (!res.ok || !active) return;
          const found = (await res.json()) as { identity: string };
          active = false;
          clearInterval(timer);
          await identityStore.adoptPending(found.identity);
          toast.show('Zařízení je připojené k identitě.');
          setStarted(false);
        })
        .catch(() => undefined);
    }, 2000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [started, toast]);

  return (
    <div className={styles.stack}>
      <p className={styles.meta}>
        Na novém zařízení vyrobíš nový klíč a ukážeš jeho kód. Na zařízení, které už identitu má, ho
        naskenuješ. Nový klíč nikdy neopustí nové zařízení.
      </p>
      {started ? (
        <>
          <ShownCode
            testId="link-code"
            label="Kód nového zařízení"
            make={async () => {
              const stored = (await loadDeviceKey(PENDING_SLOT)) ?? (await resetSlot(PENDING_SLOT));
              const who = await toClientIdentity(stored);
              signer.current = who.signer;
              return makeCode<LinkCodeData>(
                CODE_KINDS.deviceLink,
                { label: 'nové zařízení' },
                who.signer,
              );
            }}
          />
          <p className={styles.meta} role="status">
            Čekám, až stávající zařízení kód potvrdí…
          </p>
        </>
      ) : (
        <Button
          variant="outline"
          onClick={() =>
            void action.run(async () => {
              await resetSlot(PENDING_SLOT);
              setStarted(true);
            })
          }
          data-testid="link-start"
        >
          Připojit toto zařízení k jiné identitě
        </Button>
      )}
      <ErrorLine error={action.error} />
    </div>
  );
}

export default function Devices() {
  const identity = useIdentity();
  const { create } = useRecords();
  const toast = useToast();
  const action = useAction();
  const [myKey, setMyKey] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);

  useEffect(() => {
    void identityStore.current().then((who) => setMyKey(who.signer.key));
  }, [identity.identity]);

  const keys = identity.info?.keys ?? [];

  async function attach(code: string, label?: string) {
    let verified;
    try {
      verified = await verifySignedCode<LinkCodeData>(code, { kind: CODE_KINDS.deviceLink });
    } catch (error) {
      if (error instanceof CodeError) throw error;
      throw error;
    }
    if (!identity.identity) throw new Error('Tahle identita ještě není připravená.');
    await create('deviceKey', {
      identity: identity.identity,
      key: verified.key,
      label: label ?? verified.data?.label ?? 'další zařízení',
    });
    await identity.refresh();
    toast.show('Nový klíč je připojený k tvé identitě.');
  }

  async function simulate() {
    const signer = await signerFromKeyPair(await generateDeviceKey());
    const code = await makeCode<LinkCodeData>(
      CODE_KINDS.deviceLink,
      { label: 'simulované zařízení' },
      signer,
    );
    await attach(code);
  }

  return (
    <div className={styles.stack}>
      <Back />
      <h1 className={styles.title}>Zařízení a klíče</h1>
      <p className={styles.lead}>
        Identita je trvalá, klíče se střídají. Když klíč zamkneš, přestane platit od téhle chvíle:
        nové záznamy server odmítne, starší zůstanou.
      </p>

      <Card title="Klíče tvé identity">
        <ul className={styles.list} data-testid="key-list">
          {keys.map((key) => (
            <li key={key.key} className={styles.item}>
              <span className={styles.itemText}>
                <span className={styles.mono}>{shortKey(key.key)}</span>
                <span className={styles.meta}>
                  přidán {new Date(key.addedAt).toLocaleString('cs-CZ')}
                  {key.revokedAt
                    ? `, zamčený ${new Date(key.revokedAt).toLocaleString('cs-CZ')}`
                    : ''}
                </span>
              </span>
              <span className={styles.row}>
                {key.key === myKey ? <Tag tone="accent">toto zařízení</Tag> : null}
                {key.revokedAt ? (
                  <Tag tone="warn">zamčený</Tag>
                ) : confirm === key.key ? (
                  <Button
                    size="sm"
                    variant="accent"
                    disabled={action.busy}
                    onClick={() =>
                      void action.run(async () => {
                        await create('keyRevocation', {
                          identity: identity.identity as string,
                          key: key.key,
                          reason: 'lost',
                        });
                        setConfirm(null);
                        await identity.refresh();
                        toast.show('Klíč je zamčený.');
                      })
                    }
                  >
                    Opravdu zamknout
                  </Button>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => setConfirm(key.key)}>
                    Zamknout
                  </Button>
                )}
              </span>
            </li>
          ))}
        </ul>
        {confirm && confirm === myKey ? (
          <p className={styles.notice}>
            Zamykáš klíč tohohle zařízení. Pak tu půjdeš jen číst, dokud identitu neobnovíš.
          </p>
        ) : null}
        <ErrorLine error={action.error} />
      </Card>

      <Card title="Přidat druhé zařízení">
        <h3>Na stávajícím zařízení</h3>
        <CodeInput
          label="Kód nového zařízení"
          submitLabel="Připojit zařízení"
          busy={action.busy}
          testId="link-code-input"
          onSubmit={(code) => void action.run(() => attach(code))}
        />
        <Button
          variant="outline"
          disabled={action.busy}
          onClick={() => void action.run(simulate)}
          data-testid="link-simulate"
        >
          Připojit simulované zařízení
        </Button>
        <h3>Na novém zařízení</h3>
        <LinkThisDevice />
      </Card>
    </div>
  );
}
