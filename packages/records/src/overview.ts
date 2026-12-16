/**
 * Generates TYPES.md: a readable overview of every record type with an example.
 * Run `pnpm --filter @beroun/records overview` after changing a type.
 * A test fails when TYPES.md is out of date.
 */
import { formatSeconds } from './envelope.js';
import { VISIBILITY_LABELS, type RecordTypeDefinition, type WriterRule } from './define.js';
import { AGENT_LABELS, TIER_LABELS } from './ids.js';
import { RecordTypes } from './registry.js';
import type { SchemaDef } from './schema.js';

function writer(rule: WriterRule): string {
  switch (rule.kind) {
    case 'person':
      return rule.minTier === 'anonymous'
        ? 'člověk (i anonymní)'
        : `člověk od stupně „${TIER_LABELS[rule.minTier]}“`;
    case 'institution':
      return rule.roles
        ? `za instituci její ${rule.roles.map((r) => (r === 'admin' ? 'správce' : r)).join(', ')}`
        : 'za instituci její člen';
    case 'instance':
      return 'instance klíčem města';
    case 'agent':
      return `agent ${AGENT_LABELS[rule.role]}`;
    case 'selfKey':
      return 'jednorázový klíč bez identity';
  }
}

function expiry(definition: RecordTypeDefinition): string {
  const policy = definition.expiry;
  const base =
    policy.default === null
      ? 'neexpiruje'
      : typeof policy.default === 'number'
        ? `výchozí ${formatSeconds(policy.default)}`
        : 'výchozí podle obsahu';
  const max = policy.max === null ? '' : `, nejvýš ${formatSeconds(policy.max)}`;
  const archive =
    policy.default !== null &&
    policy.cityArchive !== false &&
    definition.visibility.includes('public')
      ? '; záznamy města se smí archivovat bez expirace'
      : '';
  return `${base}${max}${archive}`;
}

function typeOf(def: SchemaDef): string {
  switch (def.type) {
    case 'string':
      if (def.enum) return def.enum.map((v) => `\`${v}\``).join(' \\| ');
      return def.format ? `text (${def.format})` : 'text';
    case 'integer':
      return 'celé číslo';
    case 'boolean':
      return 'ano/ne';
    case 'array':
      return `pole: ${typeOf(def.items)}`;
    case 'object':
      return 'objekt';
    case 'ref':
      return `\`${def.name}\``;
    case 'unknown':
      return 'cokoli';
  }
}

export function renderOverview(): string {
  const lines: string[] = [
    '# Přehled typů záznamů',
    '',
    'Vygenerováno z definic v `src/types/` příkazem `pnpm --filter @beroun/records overview`. Ručně neupravuj.',
    '',
    'Každý záznam má obálku (typ, instance, autor, klíč zařízení, čas, expirace, viditelnost, podpis), viz [README](README.md). Tady je jen tělo (`body`).',
    '',
    '| Klíč v kódu | Typ | Česky | Kdo smí psát |',
    '|---|---|---|---|',
  ];
  for (const [key, definition] of Object.entries(RecordTypes) as [string, RecordTypeDefinition][]) {
    lines.push(
      `| \`${key}\` | \`${definition.type}\` | ${definition.title} | ${definition.writers.map(writer).join('; ')} |`,
    );
  }
  for (const [key, definition] of Object.entries(RecordTypes) as [string, RecordTypeDefinition][]) {
    lines.push(
      '',
      `## ${definition.title} · \`${definition.type}\``,
      '',
      definition.description,
      '',
    );
    lines.push(`- **Klíč v kódu:** \`RecordTypes.${key}\``);
    lines.push(`- **Kdo smí psát:** ${definition.writers.map(writer).join('; ')}`);
    lines.push(
      `- **Viditelnost:** ${definition.visibility.map((v) => `${VISIBILITY_LABELS[v]} (\`${v}\`)`).join(', ')}`,
    );
    lines.push(`- **Expirace:** ${expiry(definition)}`);
    if (definition.rateLimit) {
      lines.push(
        `- **Limit:** ${definition.rateLimit.count} za ${formatSeconds(definition.rateLimit.perSeconds)} na autora`,
      );
    }
    if (definition.subjectField)
      lines.push(`- **Dotaz podle \`subject\`:** pole \`${definition.subjectField}\``);
    if (definition.geoField)
      lines.push(`- **Dotaz podle polohy:** pole \`${definition.geoField}\``);
    if (definition.acceptFromClients === false) lines.push('- **Píše jen server.**');
    lines.push(`- **Hlavně pro balíky:** ${definition.usedBy.join(', ')}`, '');
    lines.push('| Pole | Typ | Povinné | Poznámka |', '|---|---|---|---|');
    const body = definition.body.def;
    for (const [field, def] of Object.entries(body.properties)) {
      const note = [
        def.description,
        def.type === 'string' && def.knownValues
          ? `známé hodnoty: ${def.knownValues.join(', ')}`
          : '',
        def.type === 'string' && def.maxGraphemes ? `nejvýš ${def.maxGraphemes} znaků` : '',
      ]
        .filter(Boolean)
        .join('; ');
      lines.push(
        `| \`${field}\` | ${typeOf(def)} | ${body.required.includes(field) ? 'ano' : 'ne'} | ${note} |`,
      );
    }
    lines.push(
      '',
      'Příklad těla:',
      '',
      '```json',
      JSON.stringify(definition.example, null, 2),
      '```',
    );
  }
  lines.push('');
  return lines.join('\n');
}
