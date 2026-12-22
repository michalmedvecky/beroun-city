/**
 * Scanning the code on a parking space. The code is signed by the owner's key;
 * a made-up sticker is refused with the reason.
 */
import {
  RecordTypes,
  createSignedCode,
  generateDeviceKey,
  signerFromKeyPair,
} from '@beroun/records';
import { Button } from '@beroun/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { recordsClient } from '../../records/client';
import { CodeInput } from '../identity/components';
import { MARKET_CODE_KINDS, checkParkingCode, codeMessage, extractCode } from './codes';
import { MARKET_INSTANCES } from './data';
import { toOfferView } from './domain';
import styles from './market.module.css';
import { Back, ErrorLine } from './ui';
import { AppHead } from '../../visual/AppHead';

export default function ScanCode() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const started = useRef(false);

  const check = useCallback(
    async (scanned: string) => {
      setBusy(true);
      setProblem(null);
      try {
        const checked = await checkParkingCode(extractCode(scanned));
        const { owner, series } = checked.data;
        const page = await recordsClient.query({
          type: RecordTypes.offer.type,
          author: owner,
          instance: MARKET_INSTANCES,
          limit: 100,
        });
        const offers = page.items.map(toOfferView).filter((o) => !o.record.actingFor);
        const match = offers.find((o) => o.hash === series || o.body.series === series);
        if (!match) {
          setProblem('Kód je pravý, ale majitel už tuhle nabídku nemá (vypršela nebo ji stáhl).');
          return;
        }
        navigate(`/app/sousede/nabidka/${match.hash}`, { state: { verifiedCode: true } });
      } catch (e) {
        setProblem(codeMessage(e));
      } finally {
        setBusy(false);
      }
    },
    [navigate],
  );

  const fromLink = params.get('c');
  useEffect(() => {
    if (fromLink && !started.current) {
      started.current = true;
      void check(fromLink);
    }
  }, [fromLink, check]);

  async function forged() {
    const stranger = await signerFromKeyPair(await generateDeviceKey());
    const code = await createSignedCode(
      MARKET_CODE_KINDS.parking,
      // Claims to be the code of another identity: the key does not belong to it.
      {
        owner: 'did:demo:00000000000000000000000000000000',
        series: 'f'.repeat(64),
        title: 'Podvrh',
      },
      stranger,
      { ttlSeconds: 300 },
    );
    await check(code);
  }

  return (
    <div className={styles.stack}>
      <Back />
      <AppHead
        motif="houses"
        lead={
          <>
            Naskenuj QR kód z cedulky na parkovacím místě. Aplikace ověří podpis majitele a otevře
            jeho nabídku.
          </>
        }
      >
        Kód na stání
      </AppHead>
      <CodeInput
        label="Kód z cedulky (text nebo odkaz)"
        submitLabel="Ověřit kód"
        busy={busy}
        testId="scan-code-input"
        onSubmit={(code) => void check(code)}
      />
      <ErrorLine error={problem} />
      <Button variant="ghost" size="sm" onClick={() => void forged()} data-testid="scan-forge">
        Vyzkoušet podvržený kód
      </Button>
    </div>
  );
}
