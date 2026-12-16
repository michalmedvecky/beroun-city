/**
 * Ed25519 keys through WebCrypto. The same code runs in the browser (device keys)
 * and on the server (verification, instance and agent keys).
 *
 * Public keys travel as `did:key` identifiers (multicodec ed25519-pub, base58btc),
 * which is an existing standard and what AT Protocol uses for keys too.
 */
import {
  concatBytes,
  fromBase58,
  fromBase64Url,
  toArrayBuffer,
  toBase58,
  toBase64Url,
  utf8,
} from './encoding.js';

const ED25519 = { name: 'Ed25519' } as const;
/** Multicodec prefix for ed25519-pub (0xed, varint encoded). */
const ED25519_MULTICODEC = new Uint8Array([0xed, 0x01]);
/** PKCS#8 header for a raw 32-byte Ed25519 seed (RFC 8410). */
const PKCS8_ED25519_PREFIX = new Uint8Array([
  0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x04, 0x22, 0x04, 0x20,
]);

/** A `did:key` string of an Ed25519 public key, e.g. `did:key:z6Mk...`. */
export type DidKey = `did:key:z${string}`;

/** A WebCrypto key pair (the DOM type `CryptoKeyPair`, spelled out so that Node typings work too). */
export interface DeviceKeyPair {
  publicKey: CryptoKey;
  privateKey: CryptoKey;
}

/** Anything that can sign record bytes. A device key, an instance key, an agent key. */
export interface Signer {
  /** Public key as `did:key`. */
  readonly key: DidKey;
  sign(data: Uint8Array): Promise<Uint8Array>;
}

function subtle(): SubtleCrypto {
  const crypto = globalThis.crypto;
  if (!crypto?.subtle) {
    throw new Error('Tohle prostředí nemá WebCrypto. Je potřeba HTTPS nebo localhost.');
  }
  return crypto.subtle;
}

/** True when the runtime supports Ed25519 in WebCrypto. */
export async function supportsEd25519(): Promise<boolean> {
  try {
    await subtle().generateKey(ED25519, false, ['sign', 'verify']);
    return true;
  } catch {
    return false;
  }
}

export function publicKeyToDidKey(raw: Uint8Array): DidKey {
  if (raw.length !== 32) throw new Error('Veřejný klíč Ed25519 má 32 bajtů.');
  return `did:key:z${toBase58(concatBytes(ED25519_MULTICODEC, raw))}`;
}

export function isDidKey(value: unknown): value is DidKey {
  if (typeof value !== 'string' || !value.startsWith('did:key:z')) return false;
  try {
    didKeyToPublicKey(value as DidKey);
    return true;
  } catch {
    return false;
  }
}

export function didKeyToPublicKey(did: DidKey | string): Uint8Array {
  if (!did.startsWith('did:key:z')) throw new Error('Klíč musí být ve tvaru did:key:z…');
  const bytes = fromBase58(did.slice('did:key:z'.length));
  if (bytes.length !== 34 || bytes[0] !== 0xed || bytes[1] !== 0x01) {
    throw new Error('Klíč není Ed25519 did:key.');
  }
  return bytes.slice(2);
}

const publicKeyCache = new Map<string, Promise<CryptoKey>>();

function importPublicKey(did: string): Promise<CryptoKey> {
  let cached = publicKeyCache.get(did);
  if (!cached) {
    cached = subtle().importKey('raw', toArrayBuffer(didKeyToPublicKey(did)), ED25519, true, [
      'verify',
    ]);
    publicKeyCache.set(did, cached);
    if (publicKeyCache.size > 5000) publicKeyCache.clear();
  }
  return cached;
}

/** Verifies an Ed25519 signature. Never throws for bad input, returns false. */
export async function verifySignature(
  key: string,
  data: Uint8Array,
  signature: Uint8Array,
): Promise<boolean> {
  try {
    const publicKey = await importPublicKey(key);
    return await subtle().verify(ED25519, publicKey, toArrayBuffer(signature), toArrayBuffer(data));
  } catch {
    return false;
  }
}

/** Signer around a WebCrypto key pair. */
export async function signerFromKeyPair(pair: DeviceKeyPair): Promise<Signer> {
  const raw = new Uint8Array(await subtle().exportKey('raw', pair.publicKey));
  const key = publicKeyToDidKey(raw);
  return {
    key,
    async sign(data) {
      return new Uint8Array(await subtle().sign(ED25519, pair.privateKey, toArrayBuffer(data)));
    },
  };
}

/**
 * New device key. The private part is NOT extractable: script on the page can
 * sign with it, but cannot read it out. Store the DeviceKeyPair in IndexedDB.
 */
export async function generateDeviceKey(): Promise<DeviceKeyPair> {
  return (await subtle().generateKey(ED25519, false, ['sign', 'verify'])) as DeviceKeyPair;
}

/** New random 32-byte seed for a server key (instance or agent), base64url. */
export function generateSeed(): string {
  const seed = new Uint8Array(32);
  globalThis.crypto.getRandomValues(seed);
  return toBase64Url(seed);
}

/**
 * Signer from a 32-byte seed in base64url. For server keys that come from
 * environment variables. Never use this in the browser.
 */
export async function signerFromSeed(seedBase64Url: string): Promise<Signer> {
  const seed = fromBase64Url(seedBase64Url.trim());
  if (seed.length !== 32) throw new Error('Klíč musí být 32 bajtů v base64url.');
  const privateKey = await subtle().importKey(
    'pkcs8',
    toArrayBuffer(concatBytes(PKCS8_ED25519_PREFIX, seed)),
    ED25519,
    true,
    ['sign'],
  );
  const jwk = await subtle().exportKey('jwk', privateKey);
  if (!jwk.x) throw new Error('Z klíče nejde odvodit veřejnou část.');
  const key = publicKeyToDidKey(fromBase64Url(jwk.x));
  return {
    key,
    async sign(data) {
      return new Uint8Array(await subtle().sign(ED25519, privateKey, toArrayBuffer(data)));
    },
  };
}

/** SHA-256 as lowercase hex. */
export async function sha256Hex(data: Uint8Array | string): Promise<string> {
  const bytes = typeof data === 'string' ? utf8(data) : data;
  const digest = new Uint8Array(await subtle().digest('SHA-256', toArrayBuffer(bytes)));
  let out = '';
  for (const byte of digest) out += byte.toString(16).padStart(2, '0');
  return out;
}

export async function sha256Bytes(data: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await subtle().digest('SHA-256', toArrayBuffer(data)));
}
