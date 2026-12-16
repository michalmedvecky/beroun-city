import { Button, Card, Tag, useXRayScreen, type XRayDescription } from '@beroun/ui';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { TIER_LABELS, type Tier } from '../../demo/audience';
import { checkCodeShape, peekCode } from '../../identity/codes';
import { decodeQr, qrMatrix, qrPath } from '../../identity/qr';
import styles from './identity.module.css';

export function Back({ to = '/app/identita', children = 'Zpátky na Já' }) {
  return (
    <Link to={to} className={styles.back}>
      ← {children}
    </Link>
  );
}

export function TierTag({ tier }: { tier: Tier }) {
  return <Tag tone={tier === 'anonymous' ? 'neutral' : 'success'}>{TIER_LABELS[tier]}</Tag>;
}

/** Runs an async action with a busy flag and a Czech error message. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(async <T,>(action: () => Promise<T>): Promise<T | undefined> => {
    setBusy(true);
    setError(null);
    try {
      return await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Něco se nepovedlo.');
      return undefined;
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, error, run, setError };
}

export function ErrorLine({ error }: { error: string | null }) {
  return error ? (
    <p className={styles.error} role="alert" data-testid="error">
      {error}
    </p>
  ) : null;
}

export function QrCode({ text, label }: { text: string; label: string }) {
  const { path, viewBox } = qrPath(qrMatrix(text));
  return (
    <div className={styles.qr} data-testid="qr">
      <svg viewBox={viewBox} role="img" aria-label={label} shapeRendering="crispEdges">
        <path d={path} fill="currentColor" />
      </svg>
    </div>
  );
}

/** Seconds left until an ISO time, counting down while shown. */
export function useCountdown(until: string | null): number {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!until) return;
    const tick = () => setLeft(Math.max(0, Math.round((Date.parse(until) - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [until]);
  return left;
}

export function formatSeconds(total: number): string {
  const minutes = Math.floor(total / 60);
  const seconds = String(total % 60).padStart(2, '0');
  return `${minutes}:${seconds}`;
}

/**
 * A code shown as QR and as text. When `make` is given, the code is made again
 * shortly before it expires, so the one on the screen is always valid.
 */
export function ShownCode({
  make,
  label,
  testId = 'shown-code',
  refresh = true,
}: {
  make: () => Promise<string>;
  label: string;
  testId?: string;
  refresh?: boolean;
}) {
  const [code, setCode] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const makeRef = useRef(make);
  useEffect(() => {
    makeRef.current = make;
  });
  const left = useCountdown(expiresAt);

  const renew = useCallback(async () => {
    try {
      const fresh = await makeRef.current();
      setCode(fresh);
      setExpiresAt(peekCode(fresh)?.expiresAt ?? null);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Kód se nepodařilo vyrobit.');
    }
  }, []);

  useEffect(() => {
    void renew();
  }, [renew]);
  useEffect(() => {
    if (refresh && code && expiresAt && left <= 15) void renew();
  }, [refresh, code, expiresAt, left, renew]);

  if (error) return <ErrorLine error={error} />;
  if (!code) return <p className={styles.meta}>Dělám kód…</p>;
  return (
    <div className={styles.stack}>
      <QrCode text={code} label={label} />
      <p className={styles.meta}>
        Platí ještě <span className={styles.timer}>{formatSeconds(left)}</span>
        {refresh ? ' (obnoví se sám)' : ''}
      </p>
      <label className={styles.label}>
        Kód jako text (když kamera nejde)
        <textarea
          className={styles.textarea}
          readOnly
          value={code}
          data-testid={testId}
          onFocus={(e) => e.currentTarget.select()}
        />
      </label>
    </div>
  );
}

/** Camera that reads QR codes. Falls back to a message when there is no camera. */
export function QrScanner({
  onCode,
  onClose,
}: {
  onCode: (code: string) => void;
  onClose: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [message, setMessage] = useState('Pouštím kameru…');
  const done = useRef(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let frame = 0;
    let stopped = false;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { willReadFrequently: true });
    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setMessage('Tohle zařízení nebo prohlížeč kameru nedovolí. Vlož kód jako text.');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });
      } catch {
        setMessage('Kameru se nepodařilo pustit. Povol ji v prohlížeči, nebo vlož kód jako text.');
        return;
      }
      if (stopped || !video.current) return;
      video.current.srcObject = stream;
      await video.current.play().catch(() => undefined);
      setMessage('Namiř kameru na QR kód.');
      const scan = () => {
        const el = video.current;
        if (stopped || !el || !context) return;
        if (el.videoWidth > 0 && !done.current) {
          const scale = Math.min(1, 640 / el.videoWidth);
          canvas.width = Math.round(el.videoWidth * scale);
          canvas.height = Math.round(el.videoHeight * scale);
          context.drawImage(el, 0, 0, canvas.width, canvas.height);
          const image = context.getImageData(0, 0, canvas.width, canvas.height);
          const found = decodeQr(image.data, image.width, image.height);
          if (found) {
            done.current = true;
            onCode(found);
            return;
          }
        }
        frame = window.setTimeout(scan, 150);
      };
      scan();
    }
    void start();
    return () => {
      stopped = true;
      window.clearTimeout(frame);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [onCode]);

  return (
    <div className={styles.stack}>
      <video ref={video} className={styles.video} muted playsInline aria-label="Kamera" />
      <p className={styles.meta} role="status">
        {message}
      </p>
      <Button variant="outline" onClick={onClose}>
        Zavřít kameru
      </Button>
    </div>
  );
}

/** A code from the camera or pasted as text. */
export function CodeInput({
  label = 'Kód od druhého člověka',
  submitLabel = 'Použít kód',
  onSubmit,
  busy,
  testId = 'code-input',
}: {
  label?: string;
  submitLabel?: string;
  onSubmit: (code: string) => void;
  busy?: boolean;
  testId?: string;
}) {
  const [text, setText] = useState('');
  const [scanning, setScanning] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const submit = useCallback(
    (code: string) => {
      const shape = checkCodeShape(code);
      if (shape) {
        setProblem(shape);
        return;
      }
      setProblem(null);
      onSubmit(code.trim());
    },
    [onSubmit],
  );
  const scanned = useCallback(
    (code: string) => {
      setScanning(false);
      submit(code);
    },
    [submit],
  );

  return (
    <div className={styles.stack}>
      {scanning ? (
        <QrScanner onCode={scanned} onClose={() => setScanning(false)} />
      ) : (
        <Button variant="outline" onClick={() => setScanning(true)} disabled={busy}>
          Naskenovat kamerou
        </Button>
      )}
      <label className={styles.label}>
        {label}
        <textarea
          className={styles.textarea}
          value={text}
          onChange={(e) => setText(e.target.value)}
          data-testid={testId}
          placeholder="Vlož kód jako text"
        />
      </label>
      <ErrorLine error={problem} />
      <Button onClick={() => submit(text)} disabled={busy || !text.trim()}>
        {submitLabel}
      </Button>
    </div>
  );
}

export function Section({ title, children }: { title: ReactNode; children: ReactNode }) {
  return <Card title={title}>{children}</Card>;
}

function DeclareXRay({ description }: { description: XRayDescription }) {
  useXRayScreen(description);
  return null;
}

/**
 * Shows a screen with its own x-ray. The description is declared one tick after
 * the screen is shown, so it lands above the description of the whole feature
 * (React runs the effects of children before those of parents).
 */
export function WithXRay({
  description,
  children,
}: {
  description: XRayDescription;
  children: ReactNode;
}) {
  const [declared, setDeclared] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setDeclared(true), 0);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <>
      {children}
      {declared ? <DeclareXRay description={description} /> : null}
    </>
  );
}
