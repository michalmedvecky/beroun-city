/**
 * Export of record types as AT Protocol lexicon documents (lexicon version 1).
 *
 * This is how the schemas would be published later on a real AT Protocol
 * server. The tests check every exported document with the official
 * `@atproto/lexicon` validator.
 */
import type { RecordTypeDefinition } from './define.js';
import { allRecordTypes } from './registry.js';
import type { ObjectDef, SchemaDef } from './schema.js';

export const DEFS_NSID = 'city.beroun.defs';

type LexObject = Record<string, unknown>;

function convert(def: SchemaDef, shared: Map<string, ObjectDef>): LexObject {
  const out: LexObject = { type: def.type };
  if (def.description) out.description = def.description;
  switch (def.type) {
    case 'string':
      if (def.format && def.format !== 'hash') out.format = def.format;
      if (def.format === 'hash') out.description = def.description ?? 'SHA-256 otisk, hex';
      if (def.minLength !== undefined) out.minLength = def.minLength;
      if (def.maxLength !== undefined) out.maxLength = def.maxLength;
      if (def.maxGraphemes !== undefined) out.maxGraphemes = def.maxGraphemes;
      if (def.enum) out.enum = [...def.enum];
      if (def.knownValues) out.knownValues = [...def.knownValues];
      return out;
    case 'integer':
      if (def.minimum !== undefined) out.minimum = def.minimum;
      if (def.maximum !== undefined) out.maximum = def.maximum;
      return out;
    case 'boolean':
    case 'unknown':
      return out;
    case 'array':
      out.items = convert(def.items, shared);
      if (def.minLength !== undefined) out.minLength = def.minLength;
      if (def.maxLength !== undefined) out.maxLength = def.maxLength;
      return out;
    case 'object':
      return convertObject(def, shared);
    case 'ref':
      shared.set(def.name, def.target);
      return { type: 'ref', ref: `${DEFS_NSID}#${def.name}` };
  }
}

function convertObject(def: ObjectDef, shared: Map<string, ObjectDef>): LexObject {
  const properties: Record<string, LexObject> = {};
  for (const [key, child] of Object.entries(def.properties))
    properties[key] = convert(child, shared);
  const out: LexObject = { type: 'object', properties };
  if (def.description) out.description = def.description;
  if (def.required.length) out.required = [...def.required];
  return out;
}

/** Lexicon document of one record type. The envelope fields become record fields. */
export function toLexicon(definition: RecordTypeDefinition): LexObject {
  const shared = new Map<string, ObjectDef>();
  const body = convertObject(definition.body.def, shared);
  return {
    lexicon: 1,
    id: definition.type,
    description: `${definition.title}: ${definition.description}`,
    defs: {
      main: {
        type: 'record',
        key: 'any',
        description: definition.description,
        record: {
          type: 'object',
          required: [
            'instance',
            'author',
            'deviceKey',
            'createdAt',
            'expiresAt',
            'visibility',
            'body',
            'sig',
          ],
          nullable: ['expiresAt'],
          properties: {
            instance: { type: 'string', maxLength: 64 },
            author: { type: 'string', format: 'did' },
            deviceKey: { type: 'string', format: 'did', description: 'klíč zařízení, did:key' },
            actingFor: { type: 'string', format: 'did' },
            createdAt: { type: 'string', format: 'datetime' },
            expiresAt: { type: 'string', format: 'datetime' },
            visibility: { type: 'string', enum: [...definition.visibility] },
            audience: { type: 'array', items: { type: 'string', format: 'did' }, maxLength: 256 },
            body,
            sig: { type: 'string', description: 'podpis Ed25519 kanonické podoby, base64url' },
          },
        },
      },
    },
  };
}

/** The shared definitions (`media`, `point`, …) referenced by record lexicons. */
export function sharedDefsLexicon(): LexObject {
  const shared = new Map<string, ObjectDef>();
  for (const definition of allRecordTypes()) convertObject(definition.body.def, shared);
  const defs: Record<string, LexObject> = {};
  for (const [name, def] of [...shared.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    defs[name] = convertObject(def, shared);
  }
  return { lexicon: 1, id: DEFS_NSID, description: 'Společné části záznamů.', defs };
}

/** Every lexicon document: shared defs first, then one per type. */
export function allLexicons(): LexObject[] {
  return [sharedDefsLexicon(), ...allRecordTypes().map(toLexicon)];
}
