/**
 * What command-line tools (`tools/seed`, `tools/import`) need from the server:
 * configuration and the record service, opened in the tool's own process
 * on the same database as the server. Not used by the server itself.
 */
export { loadDotEnv, readRecordsConfig, memoryRecordsConfig, repoRoot } from './config.js';
export type { RecordsConfig } from './config.js';
export { openRecordService, type RecordService } from './records/index.js';
export { backupStamp, snapshotDatabase, pruneBackups } from './backup.js';
