/**
 * Businesses: their own tab with offers for the card, and the card itself in
 * the phone. Discounts are pretended: nobody honours them.
 */
import {
  RecordTypes,
  institutionIdForHash,
  toCoarseArea,
  type BodyOf,
  type SignedRecord,
} from '@beroun/records';
import { Button, Card, Field, Tag, useToast } from '@beroun/ui';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { TIER_LABELS, type Tier } from '../../demo/audience';
import { useIdentity } from '../../identity/useIdentity';
import { useRecords } from '../../records/useRecords';
import { CodeInput, ShownCode } from '../identity/components';
import {
  CARD_CODE_SECONDS,
  MARKET_CODE_KINDS,
  checkCardCode,
  codeMessage,
  extractCode,
  makeMarketCode,
} from './codes';
import { MARKET_INSTANCES, useOffers } from './data';
import { formatDistance, isBusinessOffer, rankByDistance } from './domain';
import { Tabs, LocationBar } from './Home';
import { useReaderLocation } from './location';
import styles from './market.module.css';
import { Back, ErrorLine, useBusy, useName } from './ui';
import { recordsClient } from '../../records/client';
import { AppHead } from '../../visual/AppHead';

interface Institution {
  id: string;
  name: string;
  kind: string;
  instance: string;
}

function useInstitutions(): Record<string, Institution> {
  const [map, setMap] = useState<Record<string, Institution>>({});
  useEffect(() => {
    let active = true;
    recordsClient
      .query({ type: RecordTypes.institution.type, instance: MARKET_INSTANCES, limit: 200 })
      .then((page) => {
        if (!active) return;
        const next: Record<string, Institution> = {};
        for (const item of page.items) {
          const body = (item.record as SignedRecord<string, BodyOf<'institution'>>).body;
          const id = institutionIdForHash(item.hash);
          next[id] = { id, name: body.name, kind: body.kind, instance: item.instance };
        }
        setMap(next);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  return map;
}

export default function Businesses() {
  const toast = useToast();
  const { create } = useRecords();
  const { info, tier } = useIdentity();
  const location = useReaderLocation();
  const { offers } = useOffers();
  const institutions = useInstitutions();
  const { busy, error, setError, run } = useBusy();
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [price, setPrice] = useState('');
  const [verdict, setVerdict] = useState<{ ok: boolean; text: string } | null>(null);

  const mineBusinesses = useMemo(
    () =>
      (info?.memberships ?? [])
        .map((m) => institutions[m.institution])
        .filter((i): i is Institution => !!i && i.kind === 'business'),
    [info, institutions],
  );
  const [chosen, setChosen] = useState<string>('');
  const business = mineBusinesses.find((b) => b.id === chosen) ?? mineBusinesses[0];

  const ranked = useMemo(
    () =>
      rankByDistance(
        offers.filter((o) => isBusinessOffer(o.record)),
        location.point,
      ),
    [offers, location.point],
  );

  async function add() {
    if (!business) return;
    if (!location.point) {
      setError('Nejdřív vyber, kde podnik je (nahoře v „Kde jsi“).');
      return;
    }
    const point = location.point;
    const created = await run(() =>
      create(
        'offer',
        {
          kind: 'sell',
          title: title.trim(),
          area: toCoarseArea(point),
          exactLocationSharing: 'everyone',
          exactLocation: point,
          ...(text.trim() ? { text: text.trim() } : {}),
          ...(price.trim() ? { price: price.trim() } : {}),
        },
        { instance: business.instance, actingFor: business.id },
      ),
    );
    if (created) {
      toast.show('Nabídka na kartu je venku.');
      setTitle('');
      setText('');
      setPrice('');
    }
  }

  async function verifyCard(scanned: string) {
    setVerdict(null);
    try {
      const checked = await checkCardCode(extractCode(scanned));
      setVerdict({
        ok: true,
        text: `Karta je v pořádku: ${checked.data.nickname ?? 'bez přezdívky'}, stupeň ${
          TIER_LABELS[checked.data.tier as Tier] ?? checked.data.tier
        }. Slevy jsou v demu naoko.`,
      });
    } catch (e) {
      setVerdict({ ok: false, text: codeMessage(e) });
    }
  }

  return (
    <div className={styles.stack}>
      <AppHead motif="houses">Sousedé</AppHead>
      <Tabs />
      <p className={styles.lead}>
        Podniky mají vlastní záložku. Vždy pod skutečným názvem, nikdy ne v bazaru mezi sousedy.
      </p>
      <Link to="/app/sousede/karta" data-testid="my-card-link">
        <Button variant="accent" tabIndex={-1}>
          Moje karta
        </Button>
      </Link>
      <LocationBar />

      <ul className={styles.list} data-testid="business-list" aria-label="Nabídky podniků na kartu">
        {ranked.map(({ item, meters }) => {
          const org = item.record.actingFor ? institutions[item.record.actingFor] : undefined;
          return (
            <li key={item.hash} className={styles.item} data-testid="business-offer">
              <span className={styles.itemText}>
                <strong>{item.body.title}</strong>
                <span className={styles.meta}>
                  {org?.name ?? 'Podnik'} · {formatDistance(meters)}
                </span>
                {item.body.text ? <span className={styles.meta}>{item.body.text}</span> : null}
              </span>
              <span className={styles.row}>
                {item.body.price ? <Tag tone="accent">{item.body.price}</Tag> : null}
                <Tag>{item.instanceName}</Tag>
              </span>
            </li>
          );
        })}
      </ul>
      {!ranked.length ? <p className={styles.meta}>Zatím tu žádný podnik nic nenabízí.</p> : null}
      <p className={styles.notice}>
        Slevy jsou v demu naoko: žádný podnik je doopravdy nehonoruje. Skutečný je jen podpis karty
        a nabídky.
      </p>

      {business ? (
        <Card title={`Přidat nabídku na kartu (${business.name})`}>
          <div className={styles.stack}>
            {mineBusinesses.length > 1 ? (
              <label className={styles.label}>
                Za který podnik
                <select
                  className={styles.select}
                  value={business.id}
                  onChange={(e) => setChosen(e.target.value)}
                >
                  {mineBusinesses.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <Field
              label="Co nabízíš"
              value={title}
              maxLength={120}
              onChange={(e) => setTitle(e.target.value)}
              data-testid="biz-title"
            />
            <Field
              label="Cena nebo sleva"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
            <Field label="Popis" value={text} onChange={(e) => setText(e.target.value)} />
            <ErrorLine error={error} />
            <Button
              variant="accent"
              disabled={busy || !title.trim()}
              onClick={() => void add()}
              data-testid="biz-add"
            >
              Zveřejnit pod názvem podniku
            </Button>
          </div>
        </Card>
      ) : tier !== 'anonymous' ? (
        <p className={styles.meta}>
          Chceš za podnik nabízet? Podnik musí mít v „Já a ověření“ tebe jako člena.
        </p>
      ) : null}

      {business ? (
        <Card title="Ověřit kartu zákazníka">
          <div className={styles.stack}>
            <p className={styles.meta}>
              Zákazník ukáže kód z „Moje karta“. Ověří se podpis jeho klíče.
            </p>
            <CodeInput
              label="Kód z karty zákazníka"
              submitLabel="Ověřit kartu"
              testId="card-code-input"
              onSubmit={(code) => void verifyCard(code)}
            />
            {verdict ? (
              <p
                className={verdict.ok ? styles.verdictOk : styles.verdictBad}
                role="status"
                data-testid="card-verdict"
              >
                {verdict.text}
              </p>
            ) : null}
          </div>
        </Card>
      ) : null}
    </div>
  );
}

export function MyCard() {
  const { identity, tier, nickname } = useIdentity();
  const name = useName(identity);
  return (
    <div className={styles.stack}>
      <Back to="/app/sousede/podniky" children="Zpátky na Podniky" />
      <AppHead motif="houses">Moje karta</AppHead>
      <div className={styles.card} data-testid="my-card">
        <strong>{nickname ?? name}</strong>
        <span>Stupeň: {TIER_LABELS[tier]}</span>
        <span>Neoficiální demo</span>
      </div>
      {identity ? (
        <ShownCode
          label="Kód karty k ukázání v podniku"
          testId="card-code"
          make={() =>
            makeMarketCode(
              MARKET_CODE_KINDS.card,
              { identity, nickname: nickname ?? name, tier },
              CARD_CODE_SECONDS,
            )
          }
        />
      ) : null}
      <p className={styles.notice}>
        Kód je podepsaný klíčem tvého zařízení a každou chvíli se obnoví. Slevy podniků jsou v demu
        naoko.
      </p>
    </div>
  );
}
