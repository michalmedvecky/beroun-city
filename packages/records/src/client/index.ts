/**
 * @beroun/records/client: HTTP client for the record API and the device key in the browser.
 */
export {
  RecordsApiError,
  RecordsClient,
  type ClientIdentity,
  type CreateOptions,
  type RecordsClientOptions,
  type StreamFilter,
} from './client.js';
export {
  loadDeviceKey,
  loadOrCreateDeviceKey,
  saveDeviceKey,
  toClientIdentity,
  type StoredDeviceKey,
} from './device.js';
