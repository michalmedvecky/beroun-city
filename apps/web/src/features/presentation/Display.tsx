/**
 * The display (`/displej`) for the projector and the shop window. No controls:
 * the presenter switches scenes from `/displej/ovladani`.
 */
import { RecordTypes, type BodyOf } from '@beroun/records';
import { Card, XRayButton } from '@beroun/ui';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useDemoState } from '../../demo/DemoState';
import { instanceById } from '../../demo/instances';
import { qrMatrix, qrPath } from '../../identity/qr';
import { AlertTakeover, useActiveAlerts, LEVEL_LABELS } from '../today/alerts';
import { useSharedRecords } from '../today/live';
import { MedvedDisplayPanel } from '../assistant/DisplayPanel';
import { WeeklyQuestionCard, LiveParticipants } from '../voting/exports';
import { presentationCall, type DisplayEvent, type Scene } from './api';
import { FederationPanel, TrustPanel } from './panels';
import { usePresentationState } from './pulse';
import { EVENT_ICONS, useDisplayEvents } from './useDisplayEvents';
import styles from './presentation.module.css';

const TransportCard = lazy(() =>
  import('../today/Transport').then((m) => ({ default: m.TransportCard })),
);
const DefectsMap = lazy(() => import('./DefectsMap'));

function useClock(): string {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 10_000);
    return () => clearInterval(timer);
  }, []);
  return now.toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' });
}

/** The link that the QR code carries. With the access code only for the presenter. */
function useJoinLink(presenter: boolean): { url: string; withCode: boolean } {
  const [join, setJoin] = useState<{ publicUrl: string | null; accessCode: string } | null>(null);
  useEffect(() => {
    if (!presenter) return;
    let active = true;
    presentationCall<{ publicUrl: string | null; accessCode: string }>('/join')
      .then((value) => active && setJoin(value))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [presenter]);
  const base = join?.publicUrl ?? window.location.origin;
  if (presenter && join) {
    return { url: `${base}/app?kod=${encodeURIComponent(join.accessCode)}`, withCode: true };
  }
  return { url: `${base}/app`, withCode: false };
}

export function JoinQr({ presenter }: { presenter: boolean }) {
  const { url, withCode } = useJoinLink(presenter);
  const { path, viewBox } = useMemo(() => qrPath(qrMatrix(url)), [url]);
  const state = usePresentationState();
  return (
    <section className={styles.join} aria-label="Vstup do dema">
      <svg
        className={styles.qr}
        viewBox={viewBox}
        role="img"
        aria-label={`QR kód s odkazem do dema${withCode ? ' i s přístupovým kódem' : ''}`}
        data-testid="join-qr"
        data-with-code={withCode}
      >
        <rect width="100%" height="100%" fill="#ffffff" />
        <path d={path} fill="#000000" />
      </svg>
      <p className={styles.joinText}>Naskenuj a jsi uvnitř</p>
      {!withCode ? <p className={styles.muted}>Přístupový kód ti řekne přednášející.</p> : null}
      <p className={styles.inside} data-testid="inside-count" aria-live="polite">
        <strong>{state?.inside ?? 0}</strong> {peopleWord(state?.inside ?? 0)} uvnitř
      </p>
    </section>
  );
}

function peopleWord(count: number): string {
  if (count === 1) return 'telefon';
  if (count >= 2 && count <= 4) return 'telefony';
  return 'telefonů';
}

export function EventStream({ events }: { events: DisplayEvent[] }) {
  return (
    <ol
      className={styles.stream}
      aria-label="Živé dění"
      aria-live="polite"
      data-testid="live-events"
    >
      {events.length === 0 ? (
        <li className={styles.muted}>Zatím je tu ticho. Zkus něco v aplikaci.</li>
      ) : null}
      {events.map((event) => (
        <li key={`${event.seq}`} className={styles.event} data-kind={event.kind}>
          <span className={styles.eventIcon} aria-hidden="true">
            {EVENT_ICONS[event.kind]}
          </span>
          <span>
            {event.text}
            {event.instance !== 'beroun' ? (
              <span className={styles.eventPlace}> · {event.instanceName}</span>
            ) : null}
          </span>
        </li>
      ))}
    </ol>
  );
}

function RoomScene({ events, presenter }: { events: DisplayEvent[]; presenter: boolean }) {
  return (
    <div className={styles.room}>
      <JoinQr presenter={presenter} />
      <div className={styles.roomLive}>
        <h2 className={styles.sceneTitle}>Právě v místnosti</h2>
        <EventStream events={events} />
        <LiveParticipants />
      </div>
      <div className={styles.roomMap}>
        <Suspense fallback={null}>
          <DefectsMap highlight={events.find((e) => e.kind === 'defect') ?? null} />
        </Suspense>
      </div>
    </div>
  );
}

function TodayEvents() {
  const { instance } = useDemoState();
  const { items } = useSharedRecords(RecordTypes.event.type, instance, 200);
  const today = new Date().toLocaleDateString('cs-CZ', { timeZone: 'Europe/Prague' });
  const list = items
    .map((item) => item.record.body as BodyOf<'event'>)
    .filter(
      (body) =>
        !body.audience?.length &&
        new Date(body.startsAt).toLocaleDateString('cs-CZ', { timeZone: 'Europe/Prague' }) ===
          today,
    )
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    .slice(0, 6);
  return (
    <Card title="Dnes se děje">
      {list.length === 0 ? <p className={styles.muted}>Dnes žádná akce v kalendáři.</p> : null}
      <ul className={styles.list}>
        {list.map((body) => (
          <li key={`${body.title}-${body.startsAt}`}>
            <strong>
              {new Date(body.startsAt).toLocaleTimeString('cs-CZ', {
                timeZone: 'Europe/Prague',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </strong>{' '}
            {body.title}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function AlertsSlide() {
  const alerts = useActiveAlerts();
  return (
    <Card title="Upozornění">
      {alerts.length === 0 ? <p className={styles.muted}>Žádné upozornění neplatí.</p> : null}
      <ul className={styles.list}>
        {alerts.slice(0, 4).map((alert) => (
          <li key={alert.hash}>
            <strong>{LEVEL_LABELS[alert.level]}:</strong> {alert.title}
          </li>
        ))}
      </ul>
    </Card>
  );
}

const SLIDES = ['today', 'transport', 'weekly', 'alerts'] as const;
const SLIDE_MS = 12_000;

function ShowcaseScene({ events }: { events: DisplayEvent[] }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setIndex((i) => (i + 1) % SLIDES.length), SLIDE_MS);
    return () => clearInterval(timer);
  }, []);
  const slide = SLIDES[index];
  return (
    <div className={styles.showcase}>
      <div className={styles.slide} key={slide} data-testid="showcase-slide" data-slide={slide}>
        {slide === 'today' ? <TodayEvents /> : null}
        {slide === 'transport' ? (
          <Card title="Odjezdy z Berouna">
            <Suspense fallback={null}>
              <TransportCard />
            </Suspense>
          </Card>
        ) : null}
        {slide === 'weekly' ? <WeeklyQuestionCard compact /> : null}
        {slide === 'alerts' ? <AlertsSlide /> : null}
      </div>
      <div className={styles.ticker}>
        <h2 className={styles.sceneTitle}>Živě z Berouna</h2>
        <EventStream events={events.slice(0, 4)} />
      </div>
    </div>
  );
}

function SceneView({ scene, presenter }: { scene: Scene; presenter: boolean }) {
  const events = useDisplayEvents();
  switch (scene) {
    case 'room':
      return <RoomScene events={events} presenter={presenter} />;
    case 'federation':
      return <FederationPanel big />;
    case 'trust':
      return <TrustPanel big />;
    case 'assistant':
      return <MedvedDisplayPanel />;
    default:
      return <ShowcaseScene events={events} />;
  }
}

function WarningStrip() {
  const warnings = useActiveAlerts().filter((a) => a.level === 'warning');
  if (!warnings.length) return null;
  return (
    <p className={styles.strip} role="status">
      <strong>{LEVEL_LABELS.warning}:</strong> {warnings.map((a) => a.title).join(' · ')}
    </p>
  );
}

export function DisplayScreen() {
  const { instance } = useDemoState();
  const state = usePresentationState();
  const clock = useClock();
  const scene: Scene = state?.scene ?? 'showcase';
  return (
    <>
      <main className={styles.display} data-testid="display" data-scene={scene}>
        {/* On the projector only danger takes over the screen; a warning is a strip.
            The takeover stays under the bar saying this is an unofficial demo. */}
        <AlertTakeover minLevel="danger" contained />
        <div className={styles.top}>
          <h1 className={styles.place}>{instanceById(instance).name}</h1>
          <span className={styles.clock}>{clock}</span>
          <XRayButton />
        </div>
        <WarningStrip />
        <SceneView scene={scene} presenter={!!state?.presenter} />
      </main>
    </>
  );
}
