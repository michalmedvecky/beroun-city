import { Button, Card, useToast } from '@beroun/ui';
import { useState } from 'react';
import { Link } from 'react-router';
import { TIER_LABELS, type Tier } from '../../demo/audience';
import { identityCall, type RecoveryView } from '../../identity/api';
import { CODE_KINDS, peekCode } from '../../identity/codes';
import { identityStore } from '../../identity/store';
import { useIdentity } from '../../identity/useIdentity';
import { Back, CodeInput, ErrorLine, useAction } from './components';
import styles from './identity.module.css';

/**
 * The desk of an official or a parent: paste or scan the code of a person
 * and confirm them. What the code is for decides what happens.
 */
export default function Confirm() {
  const identity = useIdentity();
  const toast = useToast();
  const action = useAction();
  const [code, setCode] = useState<string | null>(null);
  const [tier, setTier] = useState<Tier>('resident');
  const [ageGroup, setAgeGroup] = useState('13to15');
  const [checked, setChecked] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const peeked = code ? peekCode(code) : null;
  const who =
    typeof peeked?.data.nickname === 'string' ? peeked.data.nickname : 'člověk bez přezdívky';

  async function send(path: string, body: Record<string, unknown>, done: string) {
    const res = await identityCall<Record<string, unknown>>(
      await identityStore.current(),
      'POST',
      path,
      {
        code,
        ...body,
      },
    );
    setResult(done);
    toast.show(done);
    return res;
  }

  return (
    <div className={styles.stack}>
      <Back />
      <h1 className={styles.title}>Potvrdit někoho</h1>
      <p className={styles.lead}>
        Pracoviště úředníka a rodiče. Vlož nebo naskenuj kód člověka: ukáže ti, o co jde, a server
        ověří, že to smíš potvrdit.
      </p>

      {result ? (
        <Card title="Hotovo">
          <p className={styles.ok} data-testid="confirm-done">
            {result}
          </p>
          <Button
            variant="outline"
            onClick={() => {
              setResult(null);
              setCode(null);
              setChecked(false);
            }}
          >
            Potvrdit dalšího
          </Button>
        </Card>
      ) : !code || !peeked ? (
        <Card title="Kód člověka">
          <CodeInput
            submitLabel="Ukázat, o co jde"
            testId="confirm-code-input"
            onSubmit={(value) => {
              action.setError(null);
              setCode(value);
            }}
          />
        </Card>
      ) : (
        <Card title={`Kód: ${who}`}>
          {peeked.kind === CODE_KINDS.verifyOffice ? (
            <>
              <p>
                <strong>{who}</strong> chce být ověřen(a) na úřadě. Smíš ho potvrdit jen jako člen
                odboru nebo úřadu.
              </p>
              <label className={styles.label}>
                Stupeň
                <select
                  className={styles.select}
                  value={tier}
                  onChange={(e) => setTier(e.target.value as Tier)}
                >
                  <option value="resident">{TIER_LABELS.resident}</option>
                  <option value="citizen">{TIER_LABELS.citizen}</option>
                </select>
              </label>
              <label className={styles.choice}>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => setChecked(e.target.checked)}
                />
                <span>Zkontroloval(a) jsem doklad (naoko, nikdo nic nekontroluje).</span>
              </label>
              <Button
                variant="accent"
                block
                disabled={action.busy || !checked}
                data-testid="confirm-office"
                onClick={() =>
                  void action.run(() =>
                    send(
                      '/office/confirm',
                      { tier },
                      `${who} je potvrzený(á): ${TIER_LABELS[tier]}.`,
                    ),
                  )
                }
              >
                Potvrdit
              </Button>
            </>
          ) : null}

          {peeked.kind === CODE_KINDS.verifyParent ? (
            <>
              <p>
                <strong>{who}</strong> chce, abys ho jako rodič potvrdil(a). Vznikne dětský účet,
                který budeš nastavovat. Nikdo neověřuje, že jsi opravdu rodič.
              </p>
              <label className={styles.label}>
                Věková skupina
                <select
                  className={styles.select}
                  value={ageGroup}
                  onChange={(e) => setAgeGroup(e.target.value)}
                >
                  <option value="under13">do 13 let</option>
                  <option value="13to15">13 až 15 let</option>
                  <option value="15to18">15 až 18 let</option>
                </select>
              </label>
              <Button
                variant="accent"
                block
                disabled={action.busy}
                data-testid="confirm-parent"
                onClick={() =>
                  void action.run(() =>
                    send(
                      '/parent/confirm',
                      { ageGroup },
                      `${who} je tvoje dítě v Bráně. Nastav ho v Dítě a rodič.`,
                    ),
                  )
                }
              >
                Potvrdit jako rodič
              </Button>
            </>
          ) : null}

          {peeked.kind === CODE_KINDS.recovery ? (
            <>
              <p>
                <strong>{who}</strong> přišel(a) o mobil a obnovuje identitu na novém zařízení.
                Potvrď jen, když ho(ji) znáš a víš, že je to on(a).
              </p>
              <Button
                variant="accent"
                block
                disabled={action.busy}
                data-testid="confirm-recovery"
                onClick={() =>
                  void action.run(async () => {
                    const view = (await send(
                      '/recovery/confirm',
                      {},
                      `Potvrzeno: ${who}.`,
                    )) as unknown as RecoveryView;
                    if (view.method === 'friends') {
                      setResult(
                        `Potvrzeno: ${who}. Potvrdilo ${view.attestations} z ${view.needed}.`,
                      );
                    }
                  })
                }
              >
                Potvrdit, že je to {who}
              </Button>
            </>
          ) : null}

          {peeked.kind === CODE_KINDS.friend ? (
            <p>
              Tohle je kód kámoše. Přidáš ho v <Link to="/app/identita/kamosi">Kámoších</Link>.
            </p>
          ) : null}
          {peeked.kind === CODE_KINDS.deviceLink ? (
            <p>
              Tohle je kód nového zařízení. Připojíš ho v{' '}
              <Link to="/app/identita/zarizeni">Zařízeních a klíčích</Link>.
            </p>
          ) : null}
          <ErrorLine error={action.error} />
          <Button variant="ghost" onClick={() => setCode(null)}>
            Jiný kód
          </Button>
          <p className={styles.meta}>
            Ty jsi: {identity.nickname ?? '…'} ({TIER_LABELS[identity.tier]})
          </p>
        </Card>
      )}
    </div>
  );
}
