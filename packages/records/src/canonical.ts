/**
 * Canonical form of a record: the exact bytes that get signed and hashed.
 *
 * It is JSON with object keys sorted by UTF-16 code units and no whitespace,
 * which is the JSON Canonicalization Scheme (RFC 8785) restricted to the data
 * that AT Protocol lexicons allow: strings, integers, booleans, null, arrays and
 * objects. Floats are refused, so number formatting can never differ between
 * implementations. `undefined` values in objects are refused too, so a record
 * cannot mean two different things.
 */

export class CanonicalError extends Error {
  constructor(
    message: string,
    readonly path: string,
  ) {
    super(`${message} (${path || 'kořen'})`);
    this.name = 'CanonicalError';
  }
}

function encode(value: unknown, path: string): string {
  if (value === null) return 'null';
  switch (typeof value) {
    case 'string':
      if ((value as { isWellFormed?: () => boolean }).isWellFormed?.() === false) {
        throw new CanonicalError('Text obsahuje neplatný znak', path);
      }
      return JSON.stringify(value);
    case 'boolean':
      return value ? 'true' : 'false';
    case 'number':
      if (!Number.isSafeInteger(value)) {
        throw new CanonicalError('Čísla musí být celá a bezpečná (žádná desetinná)', path);
      }
      return Object.is(value, -0) ? '0' : String(value);
    case 'object': {
      if (Array.isArray(value)) {
        return `[${value.map((item, index) => encode(item, `${path}[${index}]`)).join(',')}]`;
      }
      const proto = Object.getPrototypeOf(value) as unknown;
      if (proto !== Object.prototype && proto !== null) {
        throw new CanonicalError('Povolené jsou jen obyčejné objekty', path);
      }
      const entries = Object.entries(value as Record<string, unknown>);
      entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
      return `{${entries
        .map(([key, item]) => {
          const childPath = path ? `${path}.${key}` : key;
          if (item === undefined) throw new CanonicalError('Hodnota undefined', childPath);
          return `${JSON.stringify(key)}:${encode(item, childPath)}`;
        })
        .join(',')}}`;
    }
    default:
      throw new CanonicalError(`Nepovolený typ hodnoty: ${typeof value}`, path);
  }
}

/** Canonical JSON text of a value. Throws `CanonicalError` for data outside the model. */
export function canonicalize(value: unknown): string {
  return encode(value, '');
}
