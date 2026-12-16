import { describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { memoryRecordsConfig } from '../../config.js';
import { testService } from '../../records/testing.js';

describe('district guide (package 11)', () => {
  it('lets the client load photo thumbnails from Wikimedia Commons, and nothing else third-party', async () => {
    const { service } = await testService();
    const app = createApp(
      {
        accessCode: 'guide-test',
        port: 0,
        webDistDir: null,
        records: memoryRecordsConfig({ dataDir: null }),
      },
      { records: service, features: [] },
    );
    const csp = (await app.request('/api/health')).headers.get('content-security-policy') ?? '';
    expect(csp).toMatch(/img-src[^;]*https:\/\/upload\.wikimedia\.org/);
    expect(csp).toMatch(/connect-src[^;]*https:\/\/upload\.wikimedia\.org/);
    expect(csp).not.toMatch(/script-src[^;]*https/);
  });
});
