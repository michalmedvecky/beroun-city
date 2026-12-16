import {
  BADGE_CODE_KIND,
  BADGE_CODE_SECONDS,
  BADGE_CODE_SKEW_MS,
  createSignedCode,
  verifySignedCode,
  type BadgeCodeData,
} from '@beroun/records';
import { Button, Card, useToast } from '@beroun/ui';
import { useState } from 'react';
import { Link } from 'react-router';
import { peekCode } from '../../identity/codes';
import { characterIdentity } from '../../identity/data';
import { identityStore } from '../../identity/store';
import { recordsClient } from '../../records/client';
import { useRecords } from '../../records/useRecords';
import { CodeInput, ErrorLine, styles, useAction } from '../clubs/shared';

/**
 * Scan a code of a place or an organizer. The code changes every few seconds
 * and the app says why a forged or an old one is refused.
 */
export default function Scan() {
  const { create } = useRecords();
  const toast = useToast();
  const action = useAction();
  const [got, setGot] = useState<string | null>(null);

  async function claim(code: string) {
    const peek = peekCode(code);
    if (!peek || peek.kind !== BADGE_CODE_KIND) {
      throw new Error('Tohle není kód odznaku. Naskenuj kód, který ukazuje pořadatel nebo místo.');
    }
    // The same check the server makes: signature, kind and time. A minute old code ends here.
    const verified = await verifySignedCode<BadgeCodeData>(code, {
      kind: BADGE_CODE_KIND,
      skewMs: BADGE_CODE_SKEW_MS,
    });
    const data = verified.data;
    if (!data?.issuer || !data.badge) throw new Error('V kódu chybí odznak.');
    const item = await create(
      'badge',
      {
        issuer: data.issuer,
        badge: data.badge,
        ...(data.challenge ? { challenge: data.challenge } : {}),
        code,
        public: false,
      },
      { visibility: 'private' },
    );
    void item;
    setGot(data.title ?? data.badge);
    toast.show('Odznak je tvůj.');
  }

  /** The organizer's phone in one device: the whole path without a second phone. */
  async function simulate(kind: 'ok' | 'old' | 'forged') {
    const coach = await characterIdentity('coach');
    const info = await recordsClient.identityInfo(coach.identity);
    const issuer = info.memberships.find(
      (m) => m.role === 'admin' || m.role === 'member',
    )?.institution;
    if (!issuer) throw new Error('Pořadatel z přepínače ještě nemá instituci. Zkus to za chvíli.');
    const data: BadgeCodeData = { issuer, badge: 'u-toho', title: 'Byl jsem u toho' };
    const signer = kind === 'forged' ? (await identityStore.current()).signer : coach.signer;
    const code = await createSignedCode(BADGE_CODE_KIND, data, signer, {
      ttlSeconds: BADGE_CODE_SECONDS,
      now: new Date(Date.now() - (kind === 'old' ? 61_000 : 0)),
    });
    await claim(code);
  }

  return (
    <div className={styles.stack}>
      <p className={styles.lead}>
        Na místě nebo na plátně uvidíš kód, který se každých pár vteřin mění. Naskenuj ho kamerou,
        nebo ho vlož jako text. Vyfocený kód ti za chvíli nebude nic platný.
      </p>
      {got ? (
        <p className={styles.ok} role="status" data-testid="badge-got">
          Máš odznak: {got}. <Link to="/app/odznaky">Ukaž sbírku</Link>
        </p>
      ) : null}
      <Card title="Kód odznaku">
        <CodeInput
          label="Kód z plátna nebo od pořadatele"
          submitLabel="Získat odznak"
          testId="badge-code-input"
          busy={action.busy}
          onSubmit={(code) => void action.run(() => claim(code))}
        />
        <ErrorLine error={action.error} />
      </Card>
      <Card title="Zkouška bez druhého telefonu">
        <p className={styles.meta}>
          Pořadatel z přepínače rolí (Trenér Honza) ukáže kód tady na jednom zařízení. Skutečně
          podepisuje jeho klíč, jen nemusíš mít druhý telefon.
        </p>
        <div className={styles.row}>
          <Button
            variant="accent"
            disabled={action.busy}
            onClick={() => void action.run(() => simulate('ok'))}
            data-testid="sim-badge-ok"
          >
            Simulovat sken z plátna
          </Button>
          <Button
            variant="outline"
            disabled={action.busy}
            onClick={() => void action.run(() => simulate('old'))}
            data-testid="sim-badge-old"
          >
            Kód starý minutu
          </Button>
          <Button
            variant="outline"
            disabled={action.busy}
            onClick={() => void action.run(() => simulate('forged'))}
            data-testid="sim-badge-forged"
          >
            Podvržený kód
          </Button>
        </div>
      </Card>
    </div>
  );
}
