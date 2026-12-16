import { Button, Card, useToast } from '@beroun/ui';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { TIER_LABELS, type Tier } from '../../demo/audience';
import { identityCall } from '../../identity/api';
import { CODE_KINDS, makeCode, type InstanceCodeData } from '../../identity/codes';
import { characterIdentity } from '../../identity/data';
import { identityStore } from '../../identity/store';
import { useIdentity } from '../../identity/useIdentity';
import { Back, ErrorLine, ShownCode, TierTag, useAction } from './components';
import { FakeBank } from './FakeBank';
import styles from './identity.module.css';

function TierChoice({
  options,
  value,
  onChange,
}: {
  options: { tier: Tier; note: string }[];
  value: Tier;
  onChange: (tier: Tier) => void;
}) {
  return (
    <fieldset className={styles.stack} style={{ border: 0, padding: 0, margin: 0 }}>
      <legend className={styles.label}>Jaký stupeň ti vyšel?</legend>
      {options.map((option) => (
        <label key={option.tier} className={styles.choice}>
          <input
            type="radio"
            name="tier"
            checked={value === option.tier}
            onChange={() => onChange(option.tier)}
          />
          <span className={styles.itemText}>
            <strong>{TIER_LABELS[option.tier]}</strong>
            <span className={styles.meta}>{option.note}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

export function VerifyHub() {
  const identity = useIdentity();
  return (
    <div className={styles.stack}>
      <Back />
      <h1 className={styles.title}>Ověřit se</h1>
      <p className={styles.lead}>
        Teď jsi <TierTag tier={identity.tier} />. Ověření je dobrovolné, otevře ti psaní příspěvků,
        nabídek a kámoše. Všechny tři cesty jsou v demu naoko: vybereš si, jaký stupeň ti vyšel.
      </p>
      <ul className={styles.menu}>
        <li>
          <Link to="banka" className={styles.menuLink} data-testid="verify-bank-link">
            <span className={styles.menuIcon} aria-hidden="true">
              🏦
            </span>
            <span className={styles.menuText}>
              <strong>Bankou nebo státní identitou</strong>
              <span className={styles.meta}>Výběr, přesměrování, návrat</span>
            </span>
          </Link>
        </li>
        <li>
          <Link to="urad" className={styles.menuLink} data-testid="verify-office-link">
            <span className={styles.menuIcon} aria-hidden="true">
              🏛️
            </span>
            <span className={styles.menuText}>
              <strong>Na úřadě</strong>
              <span className={styles.meta}>Kód na přepážku, potvrdí úředník</span>
            </span>
          </Link>
        </li>
        <li>
          <Link to="rodic" className={styles.menuLink} data-testid="verify-parent-link">
            <span className={styles.menuIcon} aria-hidden="true">
              👪
            </span>
            <span className={styles.menuText}>
              <strong>Přes rodiče (dítě)</strong>
              <span className={styles.meta}>Dítě ukáže kód, rodič ho potvrdí</span>
            </span>
          </Link>
        </li>
      </ul>
    </div>
  );
}

export function VerifyBank() {
  const identity = useIdentity();
  const toast = useToast();
  const action = useAction();
  const [method, setMethod] = useState<'bank' | 'stateId' | null>(null);
  const [tier, setTier] = useState<Tier>('citizen');
  const [done, setDone] = useState<Tier | null>(null);

  return (
    <div className={styles.stack}>
      <Back to="/app/identita/overeni" children="Zpátky na ověření" />
      <h1 className={styles.title}>Bankou nebo státní identitou</h1>
      {done ? (
        <Card title="Hotovo">
          <p className={styles.ok} data-testid="verify-done">
            Ověřeno. Teď jsi <TierTag tier={done} />.
          </p>
          <p className={styles.meta}>
            Server ti od teď povolí psát. Otevři rentgen a podívej se na potvrzení, které vzniklo.
          </p>
          <Link to="/app/identita">Zpátky na Já</Link>
        </Card>
      ) : method ? (
        <Card title="4. Co ti vyšlo?">
          <p className={styles.meta}>
            Ostrá služba by stupeň určila sama podle toho, co ví banka a stát. V demu si ho vybereš.
          </p>
          <TierChoice
            options={[
              { tier: 'visitor', note: 'Ověřený(á), ale bydlíš jinde než v Berouně.' },
              { tier: 'citizen', note: 'Trvalý pobyt v Berouně.' },
            ]}
            value={tier}
            onChange={setTier}
          />
          <ErrorLine error={action.error} />
          <Button
            variant="accent"
            block
            disabled={action.busy}
            onClick={() =>
              void action.run(async () => {
                await identityCall(await identityStore.current(), 'POST', '/verify', {
                  instance: identity.instance,
                  method,
                  tier,
                });
                await identity.refresh();
                setDone(tier);
                toast.show('Ověřeno. Stupeň je potvrzený klíčem instance.');
              })
            }
          >
            Dokončit ověření
          </Button>
        </Card>
      ) : (
        <FakeBank purpose="tě ověřit" onApproved={setMethod} />
      )}
    </div>
  );
}

export function VerifyOffice() {
  const identity = useIdentity();
  const toast = useToast();
  const action = useAction();
  const [tier, setTier] = useState<Tier>('resident');
  const [checked, setChecked] = useState(false);
  const confirmed = identity.credentials[identity.instance]?.method === 'office';

  useEffect(() => {
    const timer = setInterval(() => void identity.refresh(), 3000);
    return () => clearInterval(timer);
  }, [identity]);

  async function code(): Promise<string> {
    const who = await identityStore.current();
    return makeCode<InstanceCodeData>(
      CODE_KINDS.verifyOffice,
      {
        identity: who.identity,
        nickname: identity.nickname ?? undefined,
        instance: identity.instance,
      },
      who.signer,
    );
  }

  return (
    <div className={styles.stack}>
      <Back to="/app/identita/overeni" children="Zpátky na ověření" />
      <h1 className={styles.title}>Ověření na úřadě</h1>
      {confirmed ? (
        <Card title="Úředník tě potvrdil">
          <p className={styles.ok} data-testid="verify-done">
            Hotovo. Teď jsi <TierTag tier={identity.tier} />.
          </p>
          <Link to="/app/identita">Zpátky na Já</Link>
        </Card>
      ) : (
        <>
          <Card title="1. Ukaž tenhle kód na přepážce">
            <p className={styles.meta}>
              Úředník ho naskenuje nebo opíše do svého pracoviště (Potvrdit někoho) a potvrdí, že
              viděl tvůj doklad. Takhle se dá získat stupeň „bydlí v Berouně“, který nejde strojově
              doložit.
            </p>
            <ShownCode make={code} label="Kód pro přepážku úřadu" testId="office-code" />
            <p className={styles.meta} role="status">
              Čekám, až tě úředník potvrdí…
            </p>
          </Card>
          <Card title="Pro předvedení na jednom zařízení">
            <p className={styles.meta}>
              Úředníkem bude postava Úřednice Marie, členka Odboru dopravy. Server ověří, že smí
              potvrzovat.
            </p>
            <TierChoice
              options={[
                { tier: 'resident', note: 'Bydlí v Berouně bez trvalého pobytu.' },
                { tier: 'citizen', note: 'Trvalý pobyt v Berouně.' },
              ]}
              value={tier}
              onChange={setTier}
            />
            <label className={styles.choice}>
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) => setChecked(e.target.checked)}
              />
              <span>Úřednice zkontrolovala doklad (naoko, nikdo nic nekontroluje).</span>
            </label>
            <ErrorLine error={action.error} />
            <Button
              variant="accent"
              block
              disabled={action.busy || !checked}
              onClick={() =>
                void action.run(async () => {
                  const clerk = await characterIdentity('clerk');
                  await identityCall(clerk, 'POST', '/office/confirm', {
                    code: await code(),
                    tier,
                  });
                  await identity.refresh();
                  toast.show('Úřednice tě potvrdila.');
                })
              }
            >
              Potvrdit jako úřednice
            </Button>
          </Card>
        </>
      )}
    </div>
  );
}

export function VerifyParent() {
  const identity = useIdentity();
  const toast = useToast();
  const action = useAction();
  const [ageGroup, setAgeGroup] = useState('13to15');
  const confirmed = identity.credentials[identity.instance]?.method === 'parent';

  useEffect(() => {
    const timer = setInterval(() => void identity.refresh(), 3000);
    return () => clearInterval(timer);
  }, [identity]);

  async function code(): Promise<string> {
    const who = await identityStore.current();
    return makeCode<InstanceCodeData>(
      CODE_KINDS.verifyParent,
      {
        identity: who.identity,
        nickname: identity.nickname ?? undefined,
        instance: identity.instance,
      },
      who.signer,
    );
  }

  return (
    <div className={styles.stack}>
      <Back to="/app/identita/overeni" children="Zpátky na ověření" />
      <h1 className={styles.title}>Dítě s rodičem</h1>
      {confirmed ? (
        <Card title="Rodič tě potvrdil">
          <p className={styles.ok} data-testid="verify-done">
            Hotovo. Máš dětský účet, stupeň <TierTag tier={identity.tier} />. Rodič nastavuje, co
            smíš.
          </p>
          <Link to="/app/identita">Zpátky na Já</Link>
        </Card>
      ) : (
        <>
          <Card title="1. Ukaž tenhle kód rodiči">
            <p className={styles.meta}>
              Rodič ho ve své aplikaci (Potvrdit někoho) naskenuje nebo vloží. Tím vznikne vazba pro
              dohled: rodič pak vidí a nastavuje, co smíš.
            </p>
            <ShownCode make={code} label="Kód pro rodiče" testId="parent-code" />
          </Card>
          <Card title="Pro předvedení na jednom zařízení">
            <p className={styles.meta}>
              Rodičem bude postava Maminka Hana, občanka. Dítě nemůže mít vyšší stupeň než ona.
            </p>
            <label className={styles.label}>
              Věková skupina dítěte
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
            <ErrorLine error={action.error} />
            <Button
              variant="accent"
              block
              disabled={action.busy}
              onClick={() =>
                void action.run(async () => {
                  const parent = await characterIdentity('parent');
                  await identityCall(parent, 'POST', '/parent/confirm', {
                    code: await code(),
                    ageGroup,
                  });
                  await identity.refresh();
                  toast.show('Maminka Hana tě potvrdila.');
                })
              }
            >
              Potvrdit jako rodič
            </Button>
          </Card>
        </>
      )}
    </div>
  );
}
