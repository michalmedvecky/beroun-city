import { RecordTypes, type BodyOf, type RecordItem } from '@beroun/records';
import { BottomSheet, Button, Card, Glyph, Tag, useToast } from '@beroun/ui';
import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { TIER_LABELS } from '../../demo/audience';
import { useFriendship } from '../../identity/data';
import { tierIn } from '../../identity/store';
import { useIdentity } from '../../identity/useIdentity';
import { recordsClient } from '../../records/client';
import { useRecords } from '../../records/useRecords';
import { ShownCode } from '../identity/components';
import { getConversationBridge, type ConversationSubject } from './conversation';
import { MARKET_CODE_KINDS, PERMIT_CODE_SECONDS, makeMarketCode } from './codes';
import {
  PARKING_OR_CHARGING,
  SHARING_LABELS,
  formatDistance,
  formatMoney,
  formatRange,
  distanceTo,
  kindInfo,
  toOfferView,
  type OfferView,
} from './domain';
import { formatPoint, loadExact } from './exact';
import { useReaderLocation } from './location';
import styles from './market.module.css';
import { OwnerPanel } from './OwnerPanel';
import { PermitPanel, ReservePanel } from './ReservePanel';
import { useOfferRecords } from './records';
import { Back, ErrorLine, Notice, TrustLine, useBusy, useName } from './ui';
import { AppHead } from '../../visual/AppHead';

const CHILD_GROUPS = ['under13', '13to15'];

/** Why this identity may not react to the offer, or null. The server decides; this only explains early. */
function useReactionGate(offer: OfferView | null): string | null {
  const view = useIdentity();
  const [approved, setApproved] = useState<boolean | null>(null);
  const anyChild = Object.values(view.credentials).some(
    (c) => c.ageGroup && CHILD_GROUPS.includes(c.ageGroup),
  );
  useEffect(() => {
    if (!anyChild || !view.identity) return;
    let active = true;
    recordsClient
      .query({ type: RecordTypes.guardianSettings.type, subject: view.identity, limit: 1 })
      .then((page) => {
        const latest = page.items[0]?.record.body as BodyOf<'guardianSettings'> | undefined;
        if (active) setApproved(latest?.allowOfferReactions === true);
      })
      .catch(() => active && setApproved(false));
    return () => {
      active = false;
    };
  }, [anyChild, view.identity]);
  if (!offer) return null;
  const tier = tierIn(view, offer.instance);
  if (tier === 'anonymous') {
    return 'Reagovat smíš od stupně návštěvník. Ověření najdeš v „Já a ověření“.';
  }
  if (anyChild && approved !== true) {
    return 'Do 15 let můžeš na nabídky reagovat jen se schválením rodiče. Poproś ho o to v nastavení dohledu.';
  }
  if (!PARKING_OR_CHARGING.includes(offer.body.kind) && tier === 'visitor') {
    return `Jako ${TIER_LABELS.visitor} můžeš reagovat jen na parkování a nabíjení. Tahle nabídka je pro lidi z Berouna.`;
  }
  return null;
}

const REPORT_REASONS: { value: BodyOf<'marketReport'>['reason']; label: string }[] = [
  { value: 'scam', label: 'Vypadá to na podvod' },
  { value: 'dangerous', label: 'Nebezpečná věc nebo jednání' },
  { value: 'business', label: 'Je to firma, ne soused' },
  { value: 'inappropriate', label: 'Nevhodný obsah' },
  { value: 'other', label: 'Jiné' },
];

function ReportSheet({
  offer,
  open,
  onClose,
}: {
  offer: OfferView;
  open: boolean;
  onClose: () => void;
}) {
  const { create } = useRecords();
  const toast = useToast();
  const { busy, error, run } = useBusy();
  const [reason, setReason] = useState<BodyOf<'marketReport'>['reason']>('scam');
  const [text, setText] = useState('');
  return (
    <BottomSheet open={open} onClose={onClose} title="Nahlásit nabídku moderátorům">
      <div className={styles.stack}>
        <p className={styles.meta}>
          Hlášení vidíš jen ty. Moderátorský pohled na hlášení v demu zatím chybí (viz rentgen).
        </p>
        {REPORT_REASONS.map((r) => (
          <label key={r.value} className={styles.radioRow}>
            <input
              type="radio"
              name="reason"
              checked={reason === r.value}
              onChange={() => setReason(r.value)}
            />
            {r.label}
          </label>
        ))}
        <label className={styles.label}>
          Co se stalo (nepovinné)
          <textarea
            className={styles.textarea}
            value={text}
            maxLength={500}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <ErrorLine error={error} />
        <Button
          variant="accent"
          disabled={busy}
          data-testid="report-send"
          onClick={() =>
            void run(async () => {
              await create(
                'marketReport',
                { subject: offer.hash, reason, ...(text.trim() ? { text: text.trim() } : {}) },
                { instance: offer.instance, visibility: 'private' },
              );
              toast.show('Díky, nahlášeno.');
              onClose();
            })
          }
        >
          Odeslat hlášení
        </Button>
      </div>
    </BottomSheet>
  );
}

export default function OfferDetail() {
  const { hash = '' } = useParams();
  const navigate = useNavigate();
  const routeState = useLocation().state as { verifiedCode?: boolean } | null;
  const { identity, tier } = useIdentity();
  const location = useReaderLocation();
  const friends = useFriendship(identity).friends;
  const [item, setItem] = useState<RecordItem | null>(null);
  const [gone, setGone] = useState<string | null>(null);
  const [trustKey, setTrustKey] = useState(0);
  const [reportOpen, setReportOpen] = useState(false);
  const offer = item ? toOfferView(item) : null;
  const records = useOfferRecords(offer ? hash : null, identity);
  const gate = useReactionGate(offer);
  const authorName = useName(offer?.record.author ?? null);
  const bridge = getConversationBridge();

  useEffect(() => {
    let active = true;
    recordsClient
      .get(hash)
      .then((result) => {
        if (!active) return;
        if ('record' in result) setItem(result);
        else setGone('Tahle nabídka už není vidět. Vypršela nebo ji autor stáhl.');
      })
      .catch(
        (e: unknown) =>
          active && setGone(e instanceof Error ? e.message : 'Nabídku se nepodařilo načíst.'),
      );
    return () => {
      active = false;
    };
  }, [hash]);

  const changed = useCallback(() => {
    records.reload();
    setTrustKey((n) => n + 1);
  }, [records]);

  if (gone) {
    return (
      <div className={styles.stack}>
        <Back />
        <p className={styles.lead} data-testid="offer-gone">
          {gone}
        </p>
      </div>
    );
  }
  if (!offer) {
    return (
      <div className={styles.stack}>
        <Back />
        <p className={styles.lead}>Načítám…</p>
      </div>
    );
  }

  const info = kindInfo(offer.body.kind);
  const owner = identity !== null && offer.record.author === identity;
  const meters = distanceTo(location.point, offer);
  const expires = offer.record.expiresAt ? new Date(offer.record.expiresAt) : null;
  const charger = offer.body.charger;
  const reservable = offer.body.kind === 'parking' || (offer.body.kind === 'charging' && !!charger);
  const isFriend = !!identity && friends.includes(offer.record.author);
  const exact = offer.body.exactLocation ?? (owner ? loadExact(hash) : null);
  const subject: ConversationSubject = {
    offer: hash,
    offerTitle: offer.body.title,
    counterpart: offer.record.author,
    counterpartName: authorName,
    instance: offer.instance,
  };
  const canWrite = tier !== 'anonymous' && gate === null;

  return (
    <div className={styles.stack}>
      <Back />
      {routeState?.verifiedCode ? (
        <p className={styles.banner} role="status" data-testid="code-verified">
          Kód na stání je v pořádku: podepsal ho majitel této nabídky.
        </p>
      ) : null}
      <AppHead motif="houses" testId="offer-title">
        <Glyph symbol={info.icon} /> {offer.body.title}
      </AppHead>
      <div className={styles.row}>
        <Tag tone="accent">{info.label}</Tag>
        <Tag data-testid="offer-instance">{offer.instanceName}</Tag>
        {charger ? <Tag tone="success">sdílená nabíječka</Tag> : null}
        {offer.record.actingFor ? <Tag tone="warn">podnik</Tag> : null}
      </div>

      {offer.body.media?.length ? (
        <div className={styles.gallery}>
          {offer.body.media
            .filter((m) => m.mimeType.startsWith('image/'))
            .map((m) => (
              <img
                key={m.hash}
                className={styles.thumb}
                src={recordsClient.fileUrl(m.hash)}
                alt={m.alt ?? offer.body.title}
              />
            ))}
        </div>
      ) : null}
      {offer.body.text ? <p>{offer.body.text}</p> : null}

      <Card title="Podmínky">
        <div className={styles.stack}>
          {offer.body.conditions ? <p>{offer.body.conditions}</p> : null}
          {offer.body.price ? <p>Cena: {offer.body.price}</p> : null}
          {charger ? (
            <p>
              Nabíjení: {formatMoney(charger.pricePerKwh)} za kWh,{' '}
              {charger.who === 'friends' ? 'jen pro kámoše majitele' : 'smí kdokoli z dema'}.
            </p>
          ) : null}
          {offer.body.windows?.length ? (
            <div>
              <p className={styles.meta}>Kdy:</p>
              <ul className={styles.list}>
                {offer.body.windows.map((w, i) => (
                  <li key={i}>{formatRange(w)}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {!offer.body.conditions &&
          !offer.body.price &&
          !charger &&
          !offer.body.windows?.length ? (
            <p className={styles.meta}>Autor nenapsal žádné zvláštní podmínky.</p>
          ) : null}
          {expires ? (
            <p className={styles.meta}>
              Platí do {expires.toLocaleDateString('cs-CZ')} (30 dní, jde prodloužit).
            </p>
          ) : null}
        </div>
      </Card>

      <Card title="Kde to je">
        <div className={styles.stack}>
          <p data-testid="offer-distance">
            Veřejně jen čtverec asi 300 × 300 m, {formatDistance(meters)}.
          </p>
          <p className={styles.meta}>{SHARING_LABELS[offer.body.exactLocationSharing]}.</p>
          {offer.body.exactLocationSharing === 'everyone' && offer.body.exactLocation ? (
            <p data-testid="exact-location">
              Přesné místo: {formatPoint(offer.body.exactLocation)}
            </p>
          ) : null}
          {owner && exact && offer.body.exactLocationSharing !== 'everyone' ? (
            <p className={styles.meta}>
              Přesné místo máš jen u sebe v telefonu: {formatPoint(exact)}
            </p>
          ) : null}
          {!owner && offer.body.exactLocationSharing === 'friends' ? (
            <p className={styles.meta}>
              {isFriend
                ? 'Jsi kámoš autora. V demu ti přesné místo pošle autor kartou do konverzace.'
                : 'Přesné místo vidí jen kámoši autora.'}
            </p>
          ) : null}
        </div>
      </Card>

      <Card title={owner ? 'To jsi ty' : 'Kdo nabízí'}>
        <div className={styles.stack}>
          <TrustLine
            identity={offer.record.author}
            instance={offer.instance}
            refreshKey={trustKey}
          />
          {!owner ? (
            <div className={styles.row}>
              <Button
                variant="accent"
                disabled={!canWrite}
                onClick={() => void bridge.openConversationAbout(subject, { navigate })}
                data-testid="write-button"
              >
                Napsat
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setReportOpen(true)}
                data-testid="report-button"
              >
                Nahlásit
              </Button>
            </div>
          ) : null}
          {!owner && !canWrite ? (
            <Notice>{gate ?? 'Psát smíš od stupně návštěvník.'}</Notice>
          ) : null}
        </div>
      </Card>

      {!owner && reservable ? (
        <ReservePanel
          offer={offer}
          records={records}
          me={identity}
          gate={gate}
          friendOk={charger?.who !== 'friends' || isFriend}
          onChanged={changed}
        />
      ) : null}
      {!owner && identity ? (
        <PermitPanel offer={offer} records={records} me={identity} onChanged={changed}>
          {(permit) =>
            offer.body.kind === 'charging' && charger ? (
              <ShownCode
                label="Kód povolenky pro nabíječku"
                testId="permit-code"
                make={() =>
                  makeMarketCode(
                    MARKET_CODE_KINDS.permit,
                    { permit: permit.hash, offer: hash, holder: identity },
                    PERMIT_CODE_SECONDS,
                  )
                }
              />
            ) : null
          }
        </PermitPanel>
      ) : null}

      {owner && identity ? (
        <OwnerPanel
          offer={offer}
          item={item as RecordItem}
          records={records}
          me={identity}
          onChanged={changed}
          trustKey={trustKey}
        />
      ) : null}

      {!owner && identity && gate === null && tier !== 'anonymous' ? (
        <ExchangeBox offer={offer} records={records} me={identity} onChanged={changed} />
      ) : null}

      <ReportSheet offer={offer} open={reportOpen} onClose={() => setReportOpen(false)} />
      {owner ? null : (
        <p className={styles.meta}>
          Nabídka je veřejný záznam. Jestli se vám domluva povede, je jen na vás dvou.
        </p>
      )}
    </div>
  );
}

function ExchangeBox({
  offer,
  records,
  me,
  onChanged,
}: {
  offer: OfferView;
  records: ReturnType<typeof useOfferRecords>;
  me: string;
  onChanged: () => void;
}) {
  const { create } = useRecords();
  const toast = useToast();
  const { busy, error, run } = useBusy();
  const owner = offer.record.author;
  const mine = records.exchanges.filter((e) => e.author === me && e.body.counterpart === owner);
  const theirs = records.exchanges.filter((e) => e.author === owner && e.body.counterpart === me);
  const both = mine.length > 0 && theirs.length > 0;
  const iThanked = mine.some((e) => e.body.thanks);
  if (offer.record.actingFor) return null;
  return (
    <Card title="Proběhlo?">
      <div className={styles.stack}>
        {both ? (
          <>
            <p className={styles.ok} data-testid="exchange-done">
              Proběhlo, potvrdili jste oba. Počítadlo výměn vám obou vzrostlo.
            </p>
            {!iThanked ? (
              <Button
                variant="outline"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await create(
                      'exchange',
                      { offer: offer.hash, counterpart: owner, thanks: true },
                      { instance: offer.instance, visibility: 'private', audience: [owner] },
                    );
                    toast.show('Díky odesláno.');
                    onChanged();
                  })
                }
              >
                Poslat díky
              </Button>
            ) : (
              <p className={styles.meta}>Díky jsi poslal(a).</p>
            )}
          </>
        ) : mine.length ? (
          <p className={styles.meta} data-testid="exchange-waiting">
            Čekáš, až to potvrdí i druhá strana.
          </p>
        ) : (
          <>
            <p className={styles.meta}>
              Až se věc předá, potvrď to. Platí, když to potvrdíte oba. Žádné hvězdičky ani recenze,
              jen počítadlo a „díky“.
            </p>
            <Button
              variant="accent"
              disabled={busy}
              data-testid="exchange-confirm"
              onClick={() =>
                void run(async () => {
                  await create(
                    'exchange',
                    { offer: offer.hash, counterpart: owner },
                    { instance: offer.instance, visibility: 'private', audience: [owner] },
                  );
                  toast.show('Potvrzeno. Čeká se na druhou stranu.');
                  onChanged();
                })
              }
            >
              Proběhlo
            </Button>
          </>
        )}
        <ErrorLine error={error} />
      </div>
    </Card>
  );
}
