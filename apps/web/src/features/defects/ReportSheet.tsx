import { BottomSheet, Button, useToast } from '@beroun/ui';
import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { useIdentity } from '../../identity/useIdentity';
import { recordsClient } from '../../records/client';
import { useRecords } from '../../records/useRecords';
import { KINDS, TOWN_CENTER, kindLabel, type DefectKind } from './kinds';
import { MapView, type MapPoint } from './MapView';
import { shrinkImage } from './shrinkImage';
import styles from './DefectsScreen.module.css';

/**
 * Report a defect in three taps: open, choose the kind, send. The place starts
 * in the middle of the map and moves where the person taps. The phone's own
 * position is never stored or sent; it only helps to centre the map.
 */
export function ReportSheet({
  open,
  onClose,
  onSent,
}: {
  open: boolean;
  onClose: () => void;
  onSent: (hash: string) => void;
}) {
  const { tier } = useIdentity();
  const { create } = useRecords();
  const toast = useToast();
  const [kind, setKind] = useState<DefectKind | null>(null);
  const [text, setText] = useState('');
  const [place, setPlace] = useState<MapPoint>(TOWN_CENTER);
  const [center, setCenter] = useState<MapPoint>(TOWN_CENTER);
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const allowed = tier !== 'anonymous';

  function locate() {
    if (!navigator.geolocation) {
      toast.show('Tenhle prohlížeč polohu neumí. Klepni na mapu.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const here = {
          lat: Math.round(position.coords.latitude * 1e6),
          lon: Math.round(position.coords.longitude * 1e6),
        };
        setCenter(here);
        setPlace(here);
      },
      () => toast.show('Polohu se nepodařilo zjistit. Klepni na mapu.'),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30_000 },
    );
  }

  async function send() {
    if (!kind) return;
    setBusy(true);
    try {
      const media = [];
      if (photo) {
        const small = await shrinkImage(photo);
        const file = await recordsClient.uploadFile(small);
        media.push({
          hash: file.hash,
          mimeType: file.mimeType,
          size: file.size,
          alt: `Fotka závady: ${kindLabel(kind)}`,
        });
      }
      const item = await create('defect', {
        kind,
        text: text.trim() || `${kindLabel(kind)} (bez dalšího popisu)`,
        location: place,
        ...(media.length ? { media } : {}),
      });
      toast.show('Závada je nahlášená a už je na mapě.');
      setKind(null);
      setText('');
      setPhoto(null);
      onSent(item.hash);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'Závadu se nepovedlo odeslat.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <BottomSheet open={open} onClose={onClose} title="Nahlásit závadu" testId="report-sheet">
      {!allowed ? (
        <p>
          Hlásit závady můžeš od stupně návštěvník. Podívej se do{' '}
          <Link to="/app/identita">Já a ověření</Link>.
        </p>
      ) : (
        <div className={styles.stack}>
          <div>
            <p className={styles.label} id="kind-label">
              Co se děje?
            </p>
            <div className={styles.chips} role="group" aria-labelledby="kind-label">
              {KINDS.map((k) => (
                <Button
                  key={k.id}
                  size="sm"
                  variant={kind === k.id ? 'primary' : 'outline'}
                  aria-pressed={kind === k.id}
                  onClick={() => setKind(k.id)}
                >
                  <span aria-hidden="true">{k.icon}</span> {k.label}
                </Button>
              ))}
            </div>
          </div>

          <div>
            <p className={styles.label}>Kde to je? Klepni na mapu.</p>
            <MapView
              label="Mapa pro výběr místa závady"
              pins={[]}
              pick={place}
              center={center}
              onPick={setPlace}
            />
            <div className={styles.row}>
              <Button size="sm" variant="ghost" onClick={locate}>
                Najít mě na mapě
              </Button>
              <span className={styles.meta} data-testid="picked-place">
                {(place.lat / 1e6).toFixed(5)}, {(place.lon / 1e6).toFixed(5)}
              </span>
            </div>
          </div>

          <div>
            <label className={styles.label} htmlFor="defect-text">
              Popis (nepovinný)
            </label>
            <textarea
              id="defect-text"
              className={styles.textarea}
              rows={2}
              maxLength={1000}
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
          </div>

          <div className={styles.row}>
            <input
              ref={fileInput}
              id="defect-photo"
              className={styles.hidden}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(event) => setPhoto(event.target.files?.[0] ?? null)}
            />
            <Button size="sm" variant="outline" onClick={() => fileInput.current?.click()}>
              {photo ? 'Změnit fotku' : 'Přidat fotku'}
            </Button>
            {photo ? <span className={styles.meta}>{photo.name}</span> : null}
          </div>

          <p className={styles.meta}>
            Závada je veřejná a ukáže se na mapě přesně tam, kam klepneš. Tvoje poloha se nikam
            neposílá.
          </p>
          <Button variant="accent" block disabled={busy || !kind} onClick={() => void send()}>
            Odeslat
          </Button>
        </div>
      )}
    </BottomSheet>
  );
}
