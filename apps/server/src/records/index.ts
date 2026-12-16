/**
 * Records on the server: service, keys, file storage and the minute jobs.
 */
import type { RecordsConfig } from '../config.js';
import { DiskBlobStore, MemoryBlobStore, S3BlobStore, type BlobStore } from './blobs.js';
import { loadServiceKeys } from './keys.js';
import { RecordService } from './service.js';

export { recordRoutes } from './routes.js';
export { RecordService, type IngestContext, type IngestHook, type Viewer } from './service.js';
export { DiskBlobStore, MemoryBlobStore, S3BlobStore, type BlobStore } from './blobs.js';

export function createBlobStore(config: RecordsConfig): BlobStore {
  switch (config.storage.kind) {
    case 'disk':
      return new DiskBlobStore(config.storage.dir);
    case 's3':
      return new S3BlobStore(config.storage.s3);
    case 'memory':
      return new MemoryBlobStore();
  }
}

/** Opens the database, loads keys and issues agent delegations. */
export async function openRecordService(
  config: RecordsConfig,
  options: { now?: () => number; blobs?: BlobStore } = {},
): Promise<RecordService> {
  const keys = await loadServiceKeys(config);
  const service = new RecordService({
    config,
    keys,
    blobs: options.blobs ?? createBlobStore(config),
    now: options.now,
  });
  await service.ensureDelegations();
  return service;
}

/** Starts the checkpoint (seznam) and sweeper (úklid) jobs. Returns a stop function. */
export function startRecordJobs(service: RecordService): () => void {
  const run = (name: string, job: () => Promise<unknown>) => async () => {
    try {
      await job();
    } catch (error) {
      console.error(`Úloha ${name} selhala:`, error);
    }
  };
  const checkpoint = setInterval(
    run('seznam', () => service.createCheckpoints()),
    service.config.checkpointIntervalSeconds * 1000,
  );
  const sweep = setInterval(
    run('úklid', () => service.sweep()),
    service.config.sweepIntervalSeconds * 1000,
  );
  checkpoint.unref();
  sweep.unref();
  return () => {
    clearInterval(checkpoint);
    clearInterval(sweep);
  };
}
