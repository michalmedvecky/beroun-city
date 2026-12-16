/**
 * Signed codes: short signed payloads for QR codes and tokens. Friend codes,
 * parking codes, badge codes at a place, read sessions.
 *
 * Format: `<payload>.<signature>.<did:key>` where payload is base64url of the
 * canonical JSON `{ kind, data, issuedAt, expiresAt }`.
 */
import { canonicalize } from './canonical.js';
import { fromBase64Url, fromUtf8, toBase64Url, utf8 } from './encoding.js';
import { isDidKey, verifySignature, type DidKey, type Signer } from './keys.js';
import { isDatetime } from './schema.js';

export interface SignedCodePayload<D = unknown> {
  /** What the code is for, e.g. `friend`, `parking`, `badge`, `session`. */
  kind: string;
  data: D;
  issuedAt: string;
  expiresAt: string;
}

export interface VerifiedCode<D = unknown> extends SignedCodePayload<D> {
  /** Key that signed the code. Check that you trust it. */
  key: DidKey;
}

export class CodeError extends Error {
  constructor(
    readonly reason:
      'malformed' | 'bad_signature' | 'expired' | 'not_yet_valid' | 'wrong_kind' | 'untrusted_key',
    message: string,
  ) {
    super(message);
    this.name = 'CodeError';
  }
}

export async function createSignedCode<D>(
  kind: string,
  data: D,
  signer: Signer,
  options: { ttlSeconds: number; now?: Date },
): Promise<string> {
  const now = options.now ?? new Date();
  const payload: SignedCodePayload<D> = {
    kind,
    data,
    issuedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + options.ttlSeconds * 1000).toISOString(),
  };
  const bytes = utf8(canonicalize(payload));
  const signature = await signer.sign(bytes);
  return `${toBase64Url(bytes)}.${toBase64Url(signature)}.${signer.key}`;
}

/**
 * Verifies a signed code. Throws `CodeError` with a Czech message saying why a
 * code is refused: forged, expired, for something else, or from an unknown key.
 */
export async function verifySignedCode<D = unknown>(
  code: string,
  options: {
    kind?: string;
    /** Keys you trust. When given, a code from any other key is refused. */
    trustedKeys?: readonly string[];
    now?: number;
    /** Tolerance for clocks, in ms. Default 60 s. */
    skewMs?: number;
  } = {},
): Promise<VerifiedCode<D>> {
  const parts = code.trim().split('.');
  if (parts.length !== 3) throw new CodeError('malformed', 'Tohle není platný kód.');
  const [payloadPart = '', signaturePart = '', key = ''] = parts;
  if (!isDidKey(key)) throw new CodeError('malformed', 'Kód nemá platný klíč.');
  let bytes: Uint8Array;
  let payload: SignedCodePayload<D>;
  try {
    bytes = fromBase64Url(payloadPart);
    payload = JSON.parse(fromUtf8(bytes)) as SignedCodePayload<D>;
  } catch {
    throw new CodeError('malformed', 'Tohle není platný kód.');
  }
  if (
    typeof payload !== 'object' ||
    payload === null ||
    typeof payload.kind !== 'string' ||
    !isDatetime(payload.issuedAt) ||
    !isDatetime(payload.expiresAt)
  ) {
    throw new CodeError('malformed', 'Tohle není platný kód.');
  }
  let canonicalBytes: Uint8Array;
  try {
    canonicalBytes = utf8(canonicalize(payload));
  } catch {
    throw new CodeError('malformed', 'Tohle není platný kód.');
  }
  const signature = (() => {
    try {
      return fromBase64Url(signaturePart);
    } catch {
      return new Uint8Array();
    }
  })();
  const sameBytes =
    canonicalBytes.length === bytes.length && canonicalBytes.every((b, i) => b === bytes[i]);
  if (!sameBytes || !(await verifySignature(key, bytes, signature))) {
    throw new CodeError('bad_signature', 'Podpis kódu nesedí. Kód je podvržený nebo poškozený.');
  }
  if (options.trustedKeys && !options.trustedKeys.includes(key)) {
    throw new CodeError('untrusted_key', 'Kód podepsal klíč, kterému tady nevěříme.');
  }
  if (options.kind && payload.kind !== options.kind) {
    throw new CodeError('wrong_kind', 'Tenhle kód patří k něčemu jinému.');
  }
  const now = options.now ?? Date.now();
  const skew = options.skewMs ?? 60_000;
  if (Date.parse(payload.issuedAt) > now + skew) {
    throw new CodeError('not_yet_valid', 'Kód ještě neplatí. Zkontroluj hodiny v zařízení.');
  }
  if (Date.parse(payload.expiresAt) <= now - skew) {
    throw new CodeError('expired', 'Platnost kódu vypršela. Ať ti ukážou nový.');
  }
  return { ...payload, key };
}
