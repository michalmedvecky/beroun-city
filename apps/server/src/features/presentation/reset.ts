/**
 * Reset of the demo from inside the running server (package 14).
 *
 * Uses the same `resetDemo` as `pnpm reset` (tools/seed, package 04), but in
 * the server's own process, so that the server's in-memory state and the
 * phones stay in step: the reset counter goes up and every open page that
 * notices it returns to the start.
 */
import type { RecordService } from '../../records/index.js';
import { resetDemo } from '../../../../../tools/seed/src/populate.js';
import type { PresentationStore } from './state.js';

/** Queues of other features that point at records which a reset deletes. */
const STALE_TABLES = ['moderator_queue'];

let running: Promise<ResetResult> | null = null;

export interface ResetResult {
  epoch: number;
  seconds: number;
  identities: number;
}

export function isResetting(): boolean {
  return running !== null;
}

export function resetNow(records: RecordService, store: PresentationStore): Promise<ResetResult> {
  running ??= (async () => {
    const started = Date.now();
    try {
      const { manifest } = await resetDemo(records);
      for (const table of STALE_TABLES) {
        const exists = records.db.get<{ name: string }>(
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name = :table",
          { table },
        );
        if (exists) records.db.run(`DELETE FROM ${table}`, {});
      }
      store.forgetDevices();
      const state = store.update({
        epoch: store.get().epoch + 1,
        resetAt: new Date(records.now()).toISOString(),
      });
      return {
        epoch: state.epoch,
        seconds: (Date.now() - started) / 1000,
        identities: manifest.identities.length,
      };
    } finally {
      running = null;
    }
  })();
  return running;
}
