/**
 * The virtual charger: its own screen. It really verifies a permit and then
 * "lets the current flow" (the numbers are simulated, there is no hardware).
 * It runs under the key of the offer's owner; a real charger would have its own
 * key paired with the owner's phone.
 */
import {
  createSignedCode,
  generateDeviceKey,
  signerFromKeyPair,
  type RecordItem,
} from '@beroun/records';
import { Button, Card } from '@beroun/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useIdentity } from '../../identity/useIdentity';
import { recordsClient } from '../../records/client';
import { useRecords } from '../../records/useRecords';
import { CodeInput } from '../identity/components';
import { checkPermitForCharger, type PermitAccepted } from './chargerCheck';
import { MARKET_CODE_KINDS, PERMIT_CODE_SECONDS, extractCode } from './codes';
import { chargeAmount, formatMoney, formatRange, toOfferView, type OfferView } from './domain';
import { latestUsage } from './records';
import { MARKET_INSTANCES, useLiveList } from './data';
import { loadAccount, makePaymentCode } from './payment';
import styles from './market.module.css';
import { Back, ErrorLine, Qr, useName } from './ui';
import { RecordTypes, type BodyOf, type SignedRecord } from '@beroun/records';
import { AppHead } from '../../visual/AppHead';

/** Simulated power: a fast demo rate, so a "charging" shows in seconds. */
const DEMO_WH_PER_SECOND = 120;

type Phase =
  | { name: 'idle' }
  | { name: 'checking' }
  | { name: 'refused'; message: string }
  | { name: 'ready'; permit: PermitAccepted }
  | { name: 'charging'; permit: PermitAccepted; startedAt: string }
  | { name: 'ended'; permit: PermitAccepted; energyWh: number; amount: number; usageHash: string };

export default function Charger() {
  const { hash = '' } = useParams();
  const { identity } = useIdentity();
  const { create } = useRecords();
  const [offer, setOffer] = useState<OfferView | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>({ name: 'idle' });
  const [wh, setWh] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  const ownerName = useName(offer?.record.author ?? null);
  const usages = useLiveList({
    type: RecordTypes.usage.type,
    instance: MARKET_INSTANCES,
    subject: hash,
    private: true,
    enabled: !!identity && !!offer,
    scope: identity,
  });

  useEffect(() => {
    let active = true;
    recordsClient
      .get(hash)
      .then((r) => {
        if (!active) return;
        if ('record' in r) setOffer(toOfferView(r));
        else setProblem('Tahle nabídka už není vidět.');
      })
      .catch(
        (e: unknown) =>
          active && setProblem(e instanceof Error ? e.message : 'Nepovedlo se načíst.'),
      );
    return () => {
      active = false;
    };
  }, [hash]);

  useEffect(() => () => window.clearInterval(timer.current), []);

  const owner = !!identity && offer?.record.author === identity;
  const charger = offer?.body.charger;

  const verify = useCallback(
    async (scanned: string) => {
      if (!offer) return;
      setPhase({ name: 'checking' });
      try {
        const accepted = await checkPermitForCharger(
          extractCode(scanned),
          { offer: offer.hash, owner: offer.record.author },
          {
            lookup: (id) => recordsClient.identityInfo(id),
            getRecord: (h) => recordsClient.get(h),
            usageStatus: async (permit) => {
              const page = await recordsClient.query({
                type: RecordTypes.usage.type,
                subject: offer.hash,
                limit: 100,
              });
              const list = page.items.map((i) => {
                const record = i.record as SignedRecord<string, BodyOf<'usage'>>;
                return {
                  hash: i.hash,
                  receivedAt: i.receivedAt,
                  author: record.author,
                  body: record.body,
                  record,
                };
              });
              return latestUsage(list, permit)?.body.status ?? null;
            },
          },
        );
        setPhase({ name: 'ready', permit: accepted });
      } catch (e) {
        setPhase({
          name: 'refused',
          message: e instanceof Error ? e.message : 'Povolenka neprošla.',
        });
      }
    },
    [offer],
  );

  async function forged() {
    // A code that claims to be a holder's but is signed by a key made up just now.
    if (!offer) return;
    const stranger = await signerFromKeyPair(await generateDeviceKey());
    const code = await createSignedCode(
      MARKET_CODE_KINDS.permit,
      { permit: offer.hash, offer: offer.hash, holder: offer.record.author },
      stranger,
      { ttlSeconds: PERMIT_CODE_SECONDS },
    );
    await verify(code);
  }

  async function start(permit: PermitAccepted) {
    if (!offer) return;
    const startedAt = new Date().toISOString();
    try {
      await create(
        'usage',
        {
          offer: offer.hash,
          permit: permit.permitHash,
          holder: permit.holder,
          status: 'started',
          startedAt,
        },
        { instance: offer.instance, visibility: 'private', audience: [permit.holder] },
      );
    } catch (e) {
      setPhase({
        name: 'refused',
        message: e instanceof Error ? e.message : 'Nabíjení se nespustilo.',
      });
      return;
    }
    setWh(0);
    setPhase({ name: 'charging', permit, startedAt });
    timer.current = window.setInterval(() => setWh((w) => w + DEMO_WH_PER_SECOND), 1000);
  }

  async function stop(permit: PermitAccepted, startedAt: string) {
    if (!offer || !charger) return;
    window.clearInterval(timer.current);
    const energyWh = Math.max(wh, 10);
    const amount = chargeAmount(energyWh, charger.pricePerKwh);
    try {
      const item: RecordItem = await create(
        'usage',
        {
          offer: offer.hash,
          permit: permit.permitHash,
          holder: permit.holder,
          status: 'ended',
          startedAt,
          endedAt: new Date().toISOString(),
          energyWh,
          amount,
          paymentCode: makePaymentCode({
            iban: loadAccount(),
            amountMinor: amount,
            message: `Nabijeni ${offer.body.title} (demo)`,
          }),
        },
        { instance: offer.instance, visibility: 'private', audience: [permit.holder] },
      );
      setPhase({ name: 'ended', permit, energyWh, amount, usageHash: item.hash });
    } catch (e) {
      setPhase({ name: 'refused', message: e instanceof Error ? e.message : 'Konec se nezapsal.' });
    }
  }

  async function paid(permit: PermitAccepted) {
    if (!offer) return;
    const last = latestUsage(
      usages.items.map((i) => {
        const record = i.record as SignedRecord<string, BodyOf<'usage'>>;
        return {
          hash: i.hash,
          receivedAt: i.receivedAt,
          author: record.author,
          body: record.body,
          record,
        };
      }),
      permit.permitHash,
    );
    if (!last) return;
    await create(
      'usage',
      { ...last.body, status: 'paid' },
      { instance: offer.instance, visibility: 'private', audience: [permit.holder] },
    );
    setPhase({ name: 'idle' });
  }

  if (problem) {
    return (
      <div className={styles.stack}>
        <Back to="/app/sousede/moje" />
        <ErrorLine error={problem} />
      </div>
    );
  }
  if (!offer) return <p className={styles.lead}>Načítám…</p>;
  if (!charger || offer.body.kind !== 'charging') {
    return (
      <div className={styles.stack}>
        <Back to={`/app/sousede/nabidka/${hash}`} children="Zpátky na nabídku" />
        <p className={styles.lead}>Tohle není sdílená nabíječka s pravidly.</p>
      </div>
    );
  }
  if (!owner) {
    return (
      <div className={styles.stack}>
        <Back to={`/app/sousede/nabidka/${hash}`} children="Zpátky na nabídku" />
        <AppHead motif="houses">Virtuální nabíječka</AppHead>
        <p className={styles.notice} data-testid="charger-not-owner">
          Tuhle nabíječku spouští majitel ({ownerName}). Otevři obrazovku na jeho telefonu nebo se
          přepni na jeho identitu. V ostrém provozu by měla nabíječka vlastní klíč spárovaný s
          majitelem.
        </p>
      </div>
    );
  }

  const unpaidForPermit =
    phase.name === 'ended'
      ? latestUsage(
          usages.items.map((i) => {
            const record = i.record as SignedRecord<string, BodyOf<'usage'>>;
            return {
              hash: i.hash,
              receivedAt: i.receivedAt,
              author: record.author,
              body: record.body,
              record,
            };
          }),
          phase.permit.permitHash,
        )
      : null;

  return (
    <div className={styles.stack}>
      <Back to={`/app/sousede/nabidka/${hash}`} children="Zpátky na nabídku" />
      <AppHead
        motif="houses"
        lead={
          <>
            {offer.body.title}. Cena {formatMoney(charger.pricePerKwh)} za kWh.{' '}
            <strong>Je to pokus naoko:</strong> povolenku ověřuje doopravdy, proud ale neteče.
          </>
        }
      >
        Virtuální nabíječka
      </AppHead>

      <div className={styles.charger} data-testid="charger-screen">
        {phase.name === 'idle' || phase.name === 'refused' || phase.name === 'checking' ? (
          <>
            <p className={styles.chargerState}>Čekám na povolenku</p>
            <p className={styles.meta}>Řidič ukáže kód povolenky ze svého telefonu.</p>
            <CodeInput
              label="Kód povolenky od řidiče"
              submitLabel="Ověřit povolenku"
              busy={phase.name === 'checking'}
              testId="charger-code-input"
              onSubmit={(code) => void verify(code)}
            />
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void forged()}
              data-testid="charger-forge"
            >
              Vyzkoušet podvržený kód
            </Button>
            {phase.name === 'refused' ? (
              <p className={styles.verdictBad} role="alert" data-testid="charger-refused">
                Nabíječka nepustí proud. {phase.message}
              </p>
            ) : null}
          </>
        ) : null}

        {phase.name === 'ready' ? (
          <>
            <p className={styles.verdictOk} data-testid="charger-accepted">
              Povolenka v pořádku. Platí {formatRange(phase.permit.window)}.
            </p>
            <Button
              variant="accent"
              block
              onClick={() => void start(phase.permit)}
              data-testid="charger-start"
            >
              Pustit proud
            </Button>
          </>
        ) : null}

        {phase.name === 'charging' ? (
          <>
            <p className={styles.chargerState} data-testid="charger-state">
              Nabíjí se
            </p>
            <p className={styles.chargerNumber} data-testid="charger-wh">
              {(wh / 1000).toFixed(2).replace('.', ',')} kWh
            </p>
            <div className={styles.meter} aria-hidden="true">
              <div className={styles.meterFill} style={{ width: `${Math.min(100, wh / 50)}%` }} />
            </div>
            <p className={styles.meta}>Čísla jsou vymyšlená a běží zrychleně.</p>
            <Button
              variant="outline"
              block
              onClick={() => void stop(phase.permit, phase.startedAt)}
              data-testid="charger-stop"
            >
              Odpojit
            </Button>
          </>
        ) : null}

        {phase.name === 'ended' ? (
          <>
            <p className={styles.chargerState} data-testid="charger-ended">
              Odpojeno
            </p>
            <p className={styles.chargerNumber}>
              {(phase.energyWh / 1000).toFixed(2).replace('.', ',')} kWh ·{' '}
              {formatMoney(phase.amount)}
            </p>
            <p className={styles.meta}>Řidiči se ukázala QR platba v jeho telefonu.</p>
            {unpaidForPermit?.body.paymentCode ? (
              <Qr
                text={unpaidForPermit.body.paymentCode}
                label="QR platba"
                testId="charger-payment-qr"
              />
            ) : null}
            <Button
              variant="accent"
              block
              onClick={() => void paid(phase.permit)}
              data-testid="charger-paid"
            >
              Platba přišla
            </Button>
          </>
        ) : null}
      </div>

      <Card title="Nabíječku vidí i bez povolenky">
        <p className={styles.meta}>
          Majitel nabíječky: {ownerName}. Rezervace potvrzuje jeho telefon podle pravidel, nabíječka
          potvrzenou povolenku ověří.
        </p>
      </Card>
      <Link to={`/app/sousede/nabidka/${hash}`} className={styles.back}>
        Zpátky na nabídku
      </Link>
    </div>
  );
}
