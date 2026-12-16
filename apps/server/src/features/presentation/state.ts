/**
 * State of the presentation (package 14): the scene on the display, the demo
 * clock, the reset counter and the devices that have the demo open now.
 *
 * Kept in one small table next to the records, so that a restart of the server
 * keeps the scene and the reset counter. Devices live only in memory.
 */
import type { RecordService } from '../../records/index.js';

export const PRESENTATION_SCHEMA = `
CREATE TABLE IF NOT EXISTS presentation_state (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);`;

/** What the display shows. `showcase` is the shop window that rotates by itself. */
export const SCENES = ['showcase', 'room', 'federation', 'trust', 'assistant'] as const;
export type Scene = (typeof SCENES)[number];

export function isScene(value: unknown): value is Scene {
  return typeof value === 'string' && (SCENES as readonly string[]).includes(value);
}

export interface PresentationState {
  /** Increases with every reset. Phones that see a new value go back to the start. */
  epoch: number;
  resetAt: string | null;
  scene: Scene;
  /** Speed of the demo clock in the phones (1 = real time). */
  clockSpeed: number;
  /** Thresholds of voting lowered for a small room. */
  lowThresholds: boolean;
}

const DEFAULT_STATE: PresentationState = {
  epoch: 0,
  resetAt: null,
  scene: 'showcase',
  clockSpeed: 1,
  lowThresholds: false,
};

/** How long a device counts as "inside" after its last call. */
export const DEVICE_WINDOW_MS = 2 * 60_000;

export class PresentationStore {
  private readonly devices = new Map<string, number>();

  constructor(private readonly records: RecordService) {
    records.db.db.exec(PRESENTATION_SCHEMA);
  }

  get(): PresentationState {
    const row = this.records.db.get<{ value: string }>(
      "SELECT value FROM presentation_state WHERE key = 'state'",
      {},
    );
    if (!row) return { ...DEFAULT_STATE };
    try {
      return { ...DEFAULT_STATE, ...(JSON.parse(row.value) as Partial<PresentationState>) };
    } catch {
      return { ...DEFAULT_STATE };
    }
  }

  update(patch: Partial<PresentationState>): PresentationState {
    const next = { ...this.get(), ...patch };
    this.records.db.run(
      "INSERT INTO presentation_state (key, value) VALUES ('state', :value) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      { value: JSON.stringify(next) },
    );
    return next;
  }

  /** A device (random id from the browser, not an identity) has the demo open. */
  seen(device: string): void {
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(device)) return;
    this.devices.set(device, this.records.now());
    if (this.devices.size > 5000) this.prune();
  }

  /** Devices seen within the last two minutes. */
  devicesInside(): number {
    this.prune();
    return this.devices.size;
  }

  forgetDevices(): void {
    this.devices.clear();
  }

  private prune(): void {
    const cutoff = this.records.now() - DEVICE_WINDOW_MS;
    for (const [device, at] of this.devices) if (at < cutoff) this.devices.delete(device);
  }
}
