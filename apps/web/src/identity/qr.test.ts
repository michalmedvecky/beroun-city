import { generateDeviceKey, signerFromKeyPair } from '@beroun/records';
import { describe, expect, it } from 'vitest';
import { checkCodeShape, makeCode, peekCode } from './codes';
import { decodeQr, qrMatrix, renderMatrix } from './qr';

describe('QR kódy', () => {
  it('podepsaný kód kámoše projde QR a přečte se zpátky beze změny', async () => {
    const signer = await signerFromKeyPair(await generateDeviceKey());
    const code = await makeCode(
      'friend',
      { identity: 'did:demo:7c1e0f4b9a2d4e6f8a0b1c2d3e4f5a6b', nickname: 'Liška z Plzeňky' },
      signer,
    );
    const { pixels, width, height } = renderMatrix(qrMatrix(code));
    expect(decodeQr(pixels, width, height)).toBe(code);
  });

  it('peekCode přečte druh kódu a checkCodeShape pozná cizí text', async () => {
    const signer = await signerFromKeyPair(await generateDeviceKey());
    const code = await makeCode(
      'verify-office',
      { identity: 'did:demo:x', instance: 'beroun' },
      signer,
    );
    expect(peekCode(code)?.kind).toBe('verify-office');
    expect(peekCode('ahoj')).toBeNull();
    expect(checkCodeShape('ahoj')).toMatch(/není platný kód/);
    expect(checkCodeShape(code)).toBeNull();
  });
});
