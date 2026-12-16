/**
 * A small schema language for record bodies.
 *
 * It only knows the data types that AT Protocol lexicons know (string, integer,
 * boolean, array, object, ref, unknown), so every schema can be exported as a
 * lexicon document (see lexicon.ts). The same definition validates in the
 * browser and on the server and gives TypeScript types through `Infer`.
 *
 * Differences from lexicons, on purpose:
 * - objects are closed: a field that the schema does not know is an error;
 * - string format `hash` (our content hash) is exported as a plain string.
 */

export type StringFormat = 'datetime' | 'did' | 'uri' | 'hash' | 'language';

export interface StringDef {
  type: 'string';
  description?: string;
  format?: StringFormat;
  /** Length in UTF-8 bytes, as in lexicons. */
  minLength?: number;
  maxLength?: number;
  /** Length in user-perceived characters. */
  maxGraphemes?: number;
  /** Closed list. */
  enum?: readonly string[];
  /** Open list: documented values, others allowed. */
  knownValues?: readonly string[];
}

export interface IntegerDef {
  type: 'integer';
  description?: string;
  minimum?: number;
  maximum?: number;
}

export interface BooleanDef {
  type: 'boolean';
  description?: string;
}

export interface ArrayDef {
  type: 'array';
  description?: string;
  items: SchemaDef;
  minLength?: number;
  maxLength?: number;
}

export interface ObjectDef {
  type: 'object';
  description?: string;
  properties: Record<string, SchemaDef>;
  required: string[];
}

/** A named shared object, exported as a lexicon `ref` to `city.beroun.defs#name`. */
export interface RefDef {
  type: 'ref';
  name: string;
  target: ObjectDef;
  description?: string;
}

export interface UnknownDef {
  type: 'unknown';
  description?: string;
}

export type SchemaDef =
  StringDef | IntegerDef | BooleanDef | ArrayDef | ObjectDef | RefDef | UnknownDef;

/** A schema with the TypeScript type it describes. */
export interface Schema<T, D extends SchemaDef = SchemaDef> {
  readonly def: D;
  /** Phantom field for type inference, never set. */
  readonly __type?: T;
}

interface OptionalSchema<T> extends Schema<T> {
  readonly optional: true;
}

export type Infer<S> = S extends Schema<infer T> ? T : never;

type Simplify<T> = { [K in keyof T]: T[K] } & {};

type ObjectType<P extends Record<string, Schema<unknown>>> = Simplify<
  {
    [K in keyof P as P[K] extends OptionalSchema<unknown> ? never : K]: Infer<P[K]>;
  } & {
    [K in keyof P as P[K] extends OptionalSchema<unknown> ? K : never]?: Infer<P[K]>;
  }
>;

type Described = { description?: string };

function string(options: Omit<StringDef, 'type' | 'enum'> = {}): Schema<string, StringDef> {
  return { def: { type: 'string', ...options } };
}

function enumOf<const V extends readonly string[]>(
  values: V,
  options: Described = {},
): Schema<V[number], StringDef> {
  return { def: { type: 'string', enum: values, ...options } };
}

function integer(options: Omit<IntegerDef, 'type'> = {}): Schema<number, IntegerDef> {
  return { def: { type: 'integer', ...options } };
}

function boolean(options: Described = {}): Schema<boolean, BooleanDef> {
  return { def: { type: 'boolean', ...options } };
}

function array<T>(
  items: Schema<T>,
  options: Omit<ArrayDef, 'type' | 'items'> = {},
): Schema<T[], ArrayDef> {
  return { def: { type: 'array', items: items.def, ...options } };
}

function object<P extends Record<string, Schema<unknown>>>(
  properties: P,
  options: Described = {},
): Schema<ObjectType<P>, ObjectDef> {
  const defs: Record<string, SchemaDef> = {};
  const required: string[] = [];
  for (const [key, schema] of Object.entries(properties)) {
    defs[key] = schema.def;
    if (!('optional' in schema)) required.push(key);
  }
  return { def: { type: 'object', properties: defs, required, ...options } };
}

function optional<T>(schema: Schema<T>): OptionalSchema<T> {
  return { def: schema.def, optional: true };
}

/** Names a shared object so that lexicons can refer to it. */
function ref<T>(name: string, schema: Schema<T, ObjectDef>, options: Described = {}): Schema<T> {
  return { def: { type: 'ref', name, target: schema.def, ...options } };
}

function unknown(options: Described = {}): Schema<unknown, UnknownDef> {
  return { def: { type: 'unknown', ...options } };
}

/** Schema builders. `s.object({ text: s.string({ maxLength: 3000 }) })`. */
export const s = {
  string,
  enum: enumOf,
  integer,
  boolean,
  array,
  object,
  optional,
  ref,
  unknown,
};

// ---------------------------------------------------------------- validation

export interface ValidationIssue {
  /** Where in the value, e.g. `body.media[0].hash`. */
  path: string;
  /** What is wrong, in Czech. */
  message: string;
}

export interface ValidationResult {
  issues: ValidationIssue[];
  /** Every shared object found by its ref name, e.g. all `media` objects. */
  refs: Map<string, unknown[]>;
}

const DATETIME =
  /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])T([01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d{1,9})?(Z|[+-]([01]\d|2[0-3]):[0-5]\d)$/;
const DID = /^did:[a-z0-9]+:[a-zA-Z0-9._:%-]*[a-zA-Z0-9._-]$/;
const HASH = /^[0-9a-f]{64}$/;
const LANGUAGE = /^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{1,8})*$/;

const utf8Length = (text: string) => new TextEncoder().encode(text).length;

let segmenter: Intl.Segmenter | undefined;
function graphemeLength(text: string): number {
  segmenter ??= new Intl.Segmenter('cs', { granularity: 'grapheme' });
  return [...segmenter.segment(text)].length;
}

export function isDatetime(value: unknown): value is string {
  return typeof value === 'string' && DATETIME.test(value) && !Number.isNaN(Date.parse(value));
}

export function isHash(value: unknown): value is string {
  return typeof value === 'string' && HASH.test(value);
}

export function isDid(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 2048 && DID.test(value);
}

function checkFormat(format: StringFormat, value: string): string | null {
  switch (format) {
    case 'datetime':
      return isDatetime(value) ? null : 'čekám čas ve tvaru ISO 8601 s časovou zónou';
    case 'did':
      return isDid(value) ? null : 'čekám identifikátor ve tvaru did:…';
    case 'hash':
      return isHash(value) ? null : 'čekám otisk (64 znaků 0–9 a–f)';
    case 'language':
      return LANGUAGE.test(value) ? null : 'čekám kód jazyka, například cs';
    case 'uri':
      try {
        const url = new URL(value);
        return url.protocol ? null : 'čekám adresu';
      } catch {
        return 'čekám celou adresu, například https://…';
      }
  }
}

function typeName(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'pole';
  return typeof value;
}

function walk(def: SchemaDef, value: unknown, path: string, result: ValidationResult): void {
  const issue = (message: string): void => {
    result.issues.push({ path, message });
  };
  switch (def.type) {
    case 'string': {
      if (typeof value !== 'string') return issue(`čekám text, je tu ${typeName(value)}`);
      if (def.minLength !== undefined && utf8Length(value) < def.minLength) {
        return issue(def.minLength === 1 ? 'nesmí být prázdné' : `je moc krátké`);
      }
      if (def.maxLength !== undefined && utf8Length(value) > def.maxLength) {
        return issue(`je moc dlouhé (nejvýš ${def.maxLength} bajtů)`);
      }
      if (def.maxGraphemes !== undefined && graphemeLength(value) > def.maxGraphemes) {
        return issue(`je moc dlouhé (nejvýš ${def.maxGraphemes} znaků)`);
      }
      if (def.enum && !def.enum.includes(value)) {
        return issue(`povolené hodnoty jsou: ${def.enum.join(', ')}`);
      }
      if (def.format) {
        const problem = checkFormat(def.format, value);
        if (problem) issue(problem);
      }
      return;
    }
    case 'integer': {
      if (typeof value !== 'number' || !Number.isSafeInteger(value)) {
        return issue(`čekám celé číslo, je tu ${typeName(value)}`);
      }
      if (def.minimum !== undefined && value < def.minimum) issue(`nejméně ${def.minimum}`);
      if (def.maximum !== undefined && value > def.maximum) issue(`nejvýš ${def.maximum}`);
      return;
    }
    case 'boolean':
      if (typeof value !== 'boolean') issue(`čekám true nebo false, je tu ${typeName(value)}`);
      return;
    case 'array': {
      if (!Array.isArray(value)) return issue(`čekám pole, je tu ${typeName(value)}`);
      if (def.minLength !== undefined && value.length < def.minLength) {
        return issue(`potřebuju aspoň ${def.minLength} položek`);
      }
      if (def.maxLength !== undefined && value.length > def.maxLength) {
        return issue(`nejvýš ${def.maxLength} položek`);
      }
      value.forEach((item, index) => walk(def.items, item, `${path}[${index}]`, result));
      return;
    }
    case 'object': {
      if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        return issue(`čekám objekt, je tu ${typeName(value)}`);
      }
      const record = value as Record<string, unknown>;
      for (const key of def.required) {
        if (record[key] === undefined)
          result.issues.push({ path: join(path, key), message: 'chybí' });
      }
      for (const [key, item] of Object.entries(record)) {
        const child = def.properties[key];
        if (!child) {
          result.issues.push({ path: join(path, key), message: 'tohle pole schéma nezná' });
          continue;
        }
        if (item === undefined) continue;
        walk(child, item, join(path, key), result);
      }
      return;
    }
    case 'ref': {
      const before = result.issues.length;
      walk(def.target, value, path, result);
      if (result.issues.length === before) {
        const list = result.refs.get(def.name) ?? [];
        list.push(value);
        result.refs.set(def.name, list);
      }
      return;
    }
    case 'unknown':
      if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        issue('čekám objekt');
      }
      return;
  }
}

function join(path: string, key: string): string {
  return path ? `${path}.${key}` : key;
}

/** Validates a value against a schema. `path` prefixes every issue. */
export function validate(
  schema: Schema<unknown> | SchemaDef,
  value: unknown,
  path = '',
): ValidationResult {
  const result: ValidationResult = { issues: [], refs: new Map() };
  walk('def' in schema ? schema.def : schema, value, path, result);
  return result;
}
