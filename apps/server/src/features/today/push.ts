/**
 * Web push for crisis alerts and the morning overview.
 *
 * Standard Web Push with VAPID keys from the environment. Without keys the
 * feature is off and the app shows alerts inside the page only. Subscriptions
 * are kept in `$DATA_DIR/push-subscriptions.json` (in memory without a data
 * directory). The street of a person never reaches the server, so the morning
 * notification is the same for everybody.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { BodyOf } from '@beroun/records';
import { RecordTypes } from '@beroun/records';
import { sendNotification, setVapidDetails } from 'web-push';
import type { RecordService } from '../../records/index.js';
import type { TodayConfig } from './config.js';

export type PushTopic = 'alerts' | 'morning';

export interface PushSubscriptionJson {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

interface Stored {
  subscription: PushSubscriptionJson;
  topics: PushTopic[];
  createdAt: string;
}

interface StoreFile {
  subscriptions: Stored[];
  /** Day (Prague) of the last morning notification, `YYYY-MM-DD`. */
  lastMorning: string | null;
}

export interface PushMessage {
  title: string;
  body: string;
  url: string;
  tag: string;
}

/** Sends one message. Replaceable in tests. Throws an error with `statusCode` on failure. */
export type PushSender = (
  subscription: PushSubscriptionJson,
  message: PushMessage,
) => Promise<void>;

export function webPushSender(config: TodayConfig['push']): PushSender | null {
  if (!config.publicKey || !config.privateKey) return null;
  setVapidDetails(config.subject, config.publicKey, config.privateKey);
  return async (subscription, message) => {
    await sendNotification(subscription, JSON.stringify(message), { TTL: 3600 });
  };
}

export function pragueDay(ms: number): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Prague' }).format(new Date(ms));
}

export function pragueHour(ms: number): number {
  return Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Prague',
      hour: '2-digit',
      hourCycle: 'h23',
    }).format(new Date(ms)),
  );
}

const LEVEL_WORDS = { info: 'Informace', warning: 'Pozor', danger: 'Nebezpečí' } as const;

export class PushHub {
  private data: StoreFile = { subscriptions: [], lastMorning: null };
  private readonly file: string | null;

  constructor(
    dataDir: string | null,
    private readonly sender: PushSender | null,
    private readonly now: () => number = Date.now,
  ) {
    this.file = dataDir ? join(dataDir, 'push-subscriptions.json') : null;
    if (this.file && existsSync(this.file)) {
      try {
        this.data = JSON.parse(readFileSync(this.file, 'utf8')) as StoreFile;
      } catch {
        // A broken file means nobody is subscribed; people subscribe again.
      }
    }
  }

  get enabled(): boolean {
    return this.sender !== null;
  }

  count(): number {
    return this.data.subscriptions.length;
  }

  private save(): void {
    if (!this.file) return;
    mkdirSync(dirname(this.file), { recursive: true });
    writeFileSync(this.file, JSON.stringify(this.data), { mode: 0o600 });
  }

  subscribe(subscription: PushSubscriptionJson, topics: PushTopic[]): void {
    const rest = this.data.subscriptions.filter(
      (s) => s.subscription.endpoint !== subscription.endpoint,
    );
    rest.push({ subscription, topics, createdAt: new Date(this.now()).toISOString() });
    this.data.subscriptions = rest;
    this.save();
  }

  unsubscribe(endpoint: string): void {
    this.data.subscriptions = this.data.subscriptions.filter(
      (s) => s.subscription.endpoint !== endpoint,
    );
    this.save();
  }

  async send(topic: PushTopic, message: PushMessage): Promise<number> {
    if (!this.sender) return 0;
    const targets = this.data.subscriptions.filter((s) => s.topics.includes(topic));
    let sent = 0;
    const gone: string[] = [];
    await Promise.all(
      targets.map(async ({ subscription }) => {
        try {
          await this.sender?.(subscription, message);
          sent++;
        } catch (error) {
          const status = (error as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) gone.push(subscription.endpoint);
        }
      }),
    );
    if (gone.length) {
      this.data.subscriptions = this.data.subscriptions.filter(
        (s) => !gone.includes(s.subscription.endpoint),
      );
      this.save();
    }
    return sent;
  }

  /** Sends the morning notification once a day, after the configured hour. Returns true when sent. */
  async maybeSendMorning(morningHour: number): Promise<boolean> {
    const now = this.now();
    const day = pragueDay(now);
    if (this.data.lastMorning === day || pragueHour(now) < morningHour) return false;
    this.data.lastMorning = day;
    this.save();
    await this.send('morning', {
      title: 'Dnes v Berouně',
      body: 'Ranní přehled je hotový: svoz, vlaky, akce a co nového u kámošů.',
      url: '/app',
      tag: 'morning',
    });
    return true;
  }
}

/** Sends a push for every new crisis alert accepted by the record service. */
export function pushAlerts(records: RecordService, hub: PushHub): () => void {
  return records.onRecord((item) => {
    if (item.record.$type !== RecordTypes.alert.type) return;
    const body = item.record.body as BodyOf<'alert'>;
    void hub.send('alerts', {
      title: `${LEVEL_WORDS[body.level]}: ${body.title}`,
      body: body.text.slice(0, 160),
      url: '/app',
      tag: `alert-${item.hash.slice(0, 12)}`,
    });
  });
}
