/**
 * Web push in the browser: asks for permission, subscribes through the service
 * worker and tells the server. The service worker part is public/push-sw.js.
 * Real delivery to phones is not tested in the sandbox.
 */
export type PushTopic = 'alerts' | 'morning';

export interface PushSupport {
  supported: boolean;
  /** Why not, in Czech, for people. */
  reason?: string;
}

function isIos(): boolean {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export function pushSupport(): PushSupport {
  if (isIos() && !isStandalone()) {
    return {
      supported: false,
      reason:
        'Na iPhonu upozornění fungují jen u aplikace přidané na plochu. V Safari klepni na Sdílet, vyber Přidat na plochu a otevři Bránu odtud.',
    };
  }
  if (
    !('serviceWorker' in navigator) ||
    !('PushManager' in window) ||
    !('Notification' in window)
  ) {
    return { supported: false, reason: 'Tenhle prohlížeč upozornění v telefonu neumí.' };
  }
  if (!window.isSecureContext) {
    return { supported: false, reason: 'Upozornění fungují jen na zabezpečené adrese (https).' };
  }
  return { supported: true };
}

function keyToBytes(key: string): Uint8Array<ArrayBuffer> {
  const padded =
    key.replaceAll('-', '+').replaceAll('_', '/') + '='.repeat((4 - (key.length % 4)) % 4);
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function registration(): Promise<ServiceWorkerRegistration> {
  const timeout = new Promise<never>((_, reject) =>
    setTimeout(
      () => reject(new Error('Aplikace ještě není nainstalovaná, zkus to za chvíli.')),
      8000,
    ),
  );
  return Promise.race([navigator.serviceWorker.ready, timeout]);
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!pushSupport().supported) return null;
  try {
    return await (await registration()).pushManager.getSubscription();
  } catch {
    return null;
  }
}

async function post(path: string, body: unknown): Promise<void> {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const json = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new Error(json?.message ?? 'Server upozornění nepřijal.');
  }
}

export async function enablePush(publicKey: string, topics: PushTopic[]): Promise<void> {
  const support = pushSupport();
  if (!support.supported) throw new Error(support.reason);
  const permission = await Notification.requestPermission();
  if (permission !== 'granted')
    throw new Error('Upozornění jsi nepovolil. Jde to změnit v nastavení prohlížeče.');
  const reg = await registration();
  const existing = await reg.pushManager.getSubscription();
  const subscription =
    existing ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyToBytes(publicKey),
    }));
  await post('/api/today/push/subscribe', { subscription: subscription.toJSON(), topics });
}

export async function disablePush(): Promise<void> {
  const subscription = await currentSubscription();
  if (!subscription) return;
  await post('/api/today/push/unsubscribe', { endpoint: subscription.endpoint });
  await subscription.unsubscribe();
}
