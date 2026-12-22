import { toCoarseArea, type BodyOf, type TimeRange } from '@beroun/records';
import { Button, Card, Field, Switch, useToast } from '@beroun/ui';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useIdentity } from '../../identity/useIdentity';
import { recordsClient } from '../../records/client';
import { useRecords } from '../../records/useRecords';
import { OFFER_KINDS, SHARING_LABELS, kindInfo, type ExactSharing, type OfferKind } from './domain';
import { saveExact } from './exact';
import { shrinkImage } from './image';
import { DEMO_PLACES, useReaderLocation } from './location';
import styles from './market.module.css';
import { Back, ErrorLine, useBusy } from './ui';
import { AppHead } from '../../visual/AppHead';

interface WindowDraft {
  from: string;
  to: string;
}

function localInput(offsetHours: number): string {
  const d = new Date(Date.now() + offsetHours * 3_600_000);
  d.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function toIsoRange(window: WindowDraft): TimeRange {
  return { from: new Date(window.from).toISOString(), to: new Date(window.to).toISOString() };
}

export default function NewOffer() {
  const navigate = useNavigate();
  const toast = useToast();
  const { create, instance } = useRecords();
  const { tier } = useIdentity();
  const location = useReaderLocation();
  const { busy, error, setError, run } = useBusy();
  const [kind, setKind] = useState<OfferKind>('lend');
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [conditions, setConditions] = useState('');
  const [price, setPrice] = useState('');
  const [sharing, setSharing] = useState<ExactSharing>('onRequest');
  const [friendsOnly, setFriendsOnly] = useState(false);
  const [windows, setWindows] = useState<WindowDraft[]>([]);
  const [shared, setShared] = useState(false);
  const [who, setWho] = useState<'everyone' | 'friends'>('everyone');
  const [pricePerKwh, setPricePerKwh] = useState('7');
  const [files, setFiles] = useState<File[]>([]);

  const info = kindInfo(kind);
  const timed = kind === 'parking' || kind === 'charging';
  const friendlyCharging = kind === 'charging' && !shared;

  function pickKind(next: OfferKind) {
    setKind(next);
    setSharing(kindInfo(next).sharing);
    if (next === 'parking' || next === 'charging') {
      setWindows((current) =>
        current.length ? current : [{ from: localInput(0), to: localInput(8) }],
      );
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!location.point) {
      setError('Nejdřív řekni, kde to je: použij polohu telefonu nebo vyber místo.');
      return;
    }
    const point = location.point;
    const created = await run(async () => {
      const media: NonNullable<BodyOf<'offer'>['media']> = [];
      for (const file of files.slice(0, 6)) {
        const blob = await shrinkImage(file);
        const info = await recordsClient.uploadFile(blob);
        media.push({
          hash: info.hash,
          mimeType: info.mimeType,
          size: info.size,
          alt: title.trim() || 'Fotka k nabídce',
        });
      }
      const body: BodyOf<'offer'> = {
        kind,
        title: title.trim(),
        area: toCoarseArea(point),
        exactLocationSharing: sharing,
        ...(text.trim() ? { text: text.trim() } : {}),
        ...(media.length ? { media } : {}),
        ...(sharing === 'everyone' ? { exactLocation: point } : {}),
        ...(timed && windows.length ? { windows: windows.map(toIsoRange) } : {}),
        ...(conditions.trim() ? { conditions: conditions.trim() } : {}),
        ...(price.trim() ? { price: price.trim() } : {}),
        ...(friendsOnly || friendlyCharging ? { friendsOnly: true } : {}),
        ...(kind === 'charging' && shared
          ? {
              charger: {
                who,
                pricePerKwh: Math.round(Number(pricePerKwh.replace(',', '.')) * 100),
              },
            }
          : {}),
      };
      const item = await create('offer', body);
      if (sharing !== 'everyone') saveExact(item.hash, point);
      return item;
    });
    if (created) {
      toast.show('Nabídka je venku na 30 dní.');
      navigate(`/app/sousede/nabidka/${created.hash}`);
    }
  }

  const canSubmit = title.trim().length > 0 && !busy;

  return (
    <form className={styles.stack} onSubmit={submit} data-testid="offer-form">
      <Back />
      <AppHead motif="houses">Nová nabídka</AppHead>
      {tier === 'anonymous' ? (
        <p className={styles.notice}>
          Psát nabídky smí od stupně návštěvník. Ověř se v „Já a ověření“, jinak server nabídku
          odmítne.
        </p>
      ) : null}

      <fieldset className={styles.stack} style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className={styles.label}>Co chceš?</legend>
        <div className={styles.choices} role="group" aria-label="Druh nabídky">
          {OFFER_KINDS.map((k) => (
            <button
              key={k.kind}
              type="button"
              className={styles.choice}
              aria-pressed={kind === k.kind}
              onClick={() => pickKind(k.kind)}
              data-testid={`kind-${k.kind}`}
            >
              <span aria-hidden="true">{k.icon}</span> {k.label}
            </button>
          ))}
        </div>
      </fieldset>

      <Field
        label={kind === 'want' ? 'Co hledáš' : 'Co to je'}
        value={title}
        maxLength={120}
        onChange={(e) => setTitle(e.target.value)}
        placeholder={kind === 'want' ? 'Přívěs na víkend' : 'Vrtačka s vrtáky'}
        required
      />
      <label className={styles.label}>
        Popis
        <textarea
          className={styles.textarea}
          value={text}
          maxLength={2000}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <label className={styles.label}>
        Fotky (zmenší se v telefonu)
        <input
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => setFiles([...(e.target.files ?? [])].slice(0, 6))}
          data-testid="photo-input"
        />
      </label>
      <Field
        label="Podmínky"
        value={conditions}
        maxLength={1000}
        onChange={(e) => setConditions(e.target.value)}
        hint="Volným textem: do kdy vrátit, záloha, kdo smí."
      />
      {kind === 'sell' || kind === 'lend' || kind === 'ride' || kind === 'parking' ? (
        <Field
          label="Cena"
          value={price}
          maxLength={100}
          onChange={(e) => setPrice(e.target.value)}
          hint="Volný text, třeba „200 Kč“ nebo „zdarma“. Peníze jdou mimo platformu."
        />
      ) : null}

      {timed ? (
        <Card title="Kdy">
          <div className={styles.stack}>
            {windows.map((window, index) => (
              <div key={index} className={styles.item}>
                <label className={styles.label}>
                  Od
                  <input
                    type="datetime-local"
                    className={styles.input}
                    value={window.from}
                    onChange={(e) =>
                      setWindows((all) =>
                        all.map((w, i) => (i === index ? { ...w, from: e.target.value } : w)),
                      )
                    }
                  />
                </label>
                <label className={styles.label}>
                  Do
                  <input
                    type="datetime-local"
                    className={styles.input}
                    value={window.to}
                    onChange={(e) =>
                      setWindows((all) =>
                        all.map((w, i) => (i === index ? { ...w, to: e.target.value } : w)),
                      )
                    }
                  />
                </label>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setWindows((all) => all.filter((_, i) => i !== index))}
                >
                  Smazat okno
                </Button>
              </div>
            ))}
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setWindows((all) => [...all, { from: localInput(24), to: localInput(32) }])
              }
            >
              Přidat časové okno
            </Button>
          </div>
        </Card>
      ) : null}

      {kind === 'charging' ? (
        <Card title="Jak nabíjení nabízíš">
          <div className={styles.stack}>
            <Switch
              label="Sdílená nabíječka s pravidly a rezervací"
              checked={shared}
              onChange={setShared}
            />
            <p className={styles.meta}>
              {shared
                ? 'Rezervace se potvrdí podle tvých pravidel, řidič dostane podepsanou povolenku a nabíječka ji ověří. V demu nabíječku hraje virtuální obrazovka.'
                : 'Kamarádské nabíjení: vidí ho jen kámoši, domluva je zprávou, žádná automatika.'}
            </p>
            {shared ? (
              <>
                <label className={styles.label}>
                  Kdo smí
                  <select
                    className={styles.select}
                    value={who}
                    onChange={(e) => setWho(e.target.value as 'everyone' | 'friends')}
                  >
                    <option value="everyone">Kdokoli z demo světa</option>
                    <option value="friends">Jen moji kámoši</option>
                  </select>
                </label>
                <Field
                  label="Cena za kWh (Kč)"
                  inputMode="decimal"
                  value={pricePerKwh}
                  onChange={(e) => setPricePerKwh(e.target.value)}
                  data-testid="price-per-kwh"
                />
              </>
            ) : null}
          </div>
        </Card>
      ) : null}

      <Card title="Kde to je">
        <div className={styles.stack}>
          <p className={styles.meta}>
            Veřejně se ukáže jen čtverec asi 300 × 300 metrů. Přesné místo zůstává u tebe a sdílíš
            ho podle volby níže.
          </p>
          <div className={styles.row}>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void location.ask()}
              disabled={location.asking}
            >
              Použít polohu telefonu
            </Button>
            <select
              className={styles.select}
              aria-label="Nebo vyber místo"
              data-testid="place-select"
              value={DEMO_PLACES.find((p) => p.label === location.label)?.id ?? ''}
              onChange={(event) => {
                const place = DEMO_PLACES.find((p) => p.id === event.target.value);
                if (place) location.choose(place);
              }}
            >
              <option value="" disabled>
                Vyber místo
              </option>
              {DEMO_PLACES.map((place) => (
                <option key={place.id} value={place.id}>
                  {place.label}
                </option>
              ))}
            </select>
          </div>
          <p className={location.point ? styles.ok : styles.meta}>
            {location.point ? `Místo: ${location.label}` : 'Místo ještě není vybrané.'}
          </p>
          <fieldset className={styles.stack} style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className={styles.label}>Kdo uvidí přesné místo</legend>
            {(['onRequest', 'friends', 'everyone'] as const).map((value) => (
              <label key={value} className={styles.radioRow}>
                <input
                  type="radio"
                  name="sharing"
                  checked={sharing === value}
                  onChange={() => setSharing(value)}
                />
                <span>
                  {SHARING_LABELS[value]}
                  {value === 'friends' ? ' (v demu naoko, viz rentgen)' : ''}
                </span>
              </label>
            ))}
          </fieldset>
          {sharing === 'everyone' ? (
            <p className={styles.notice}>
              Přesné místo bude veřejné pro kohokoli, kdo má přístup k demu, a půjde zkopírovat.
            </p>
          ) : null}
        </div>
      </Card>

      {!friendlyCharging ? (
        <Switch
          label="Ukázat jen mým kámošům (filtr, ne tajemství)"
          checked={friendsOnly}
          onChange={setFriendsOnly}
        />
      ) : null}

      <p className={styles.meta}>
        Nabídka vznikne v instanci podle přepínače nahoře (
        {instance === 'beroun' ? 'Beroun' : 'Králův Dvůr'}), platí 30 dní a půjde prodloužit.{' '}
        {info.verb}.
      </p>
      <ErrorLine error={error} />
      <Button type="submit" variant="accent" block disabled={!canSubmit} data-testid="offer-submit">
        {busy ? 'Posílám…' : 'Zveřejnit nabídku'}
      </Button>
    </form>
  );
}
