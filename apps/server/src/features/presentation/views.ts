/**
 * Read-only views for the presentation: who holds the trust ("kdo to drží"),
 * the two federated instances, and the check before the presentation.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RecordTypes, agentRoleFromDid, instanceDid, type BodyOf } from '@beroun/records';
import type { SignedRecord } from '@beroun/records';
import type { RecordService } from '../../records/index.js';
import { displayEvents, type DisplayEvent } from './display.js';
import { operatorStatus, type OperatorStatus } from './operator.js';
import type { PresentationStore } from './state.js';

// ------------------------------------------------------------------ trust

export interface TrustView {
  instance: string;
  instanceName: string;
  cityKey: string;
  /** In the demo the city key is one key in one environment variable. */
  holders: { label: string; token: string }[];
  holdersNeeded: number;
  operator: OperatorStatus;
  agents: { role: string; validUntil: string; hash: string }[];
  witnesses: { instance: string; name: string; since: string; hash: string }[];
  copies: { label: string; where: string }[];
  lastCheckpoint: { seq: number; hash: string; issuedAt: string; count: number } | null;
}

/** Made-up holders and copies: the demo has none of them (the x-ray says so). */
const HOLDERS = [
  { label: 'Starosta (naoko)', token: 'hardwarový token' },
  { label: 'Místostarostka (naoko)', token: 'hardwarový token' },
  { label: 'Tajemník úřadu (naoko)', token: 'hardwarový token' },
  { label: 'Vedoucí IT (naoko)', token: 'hardwarový token' },
  { label: 'Papírová záloha v trezoru (naoko)', token: 'papír' },
];

const COPIES = [
  { label: 'Studená kopie města (naoko)', where: 'úložiště, kde provozovatel nemůže mazat' },
  { label: 'Kopie u svědka (naoko)', where: 'sousední město' },
];

function recordRows(records: RecordService, type: string, author: string) {
  return records.db.all<{ hash: string; json: string; seq: number }>(
    `SELECT hash, json, seq FROM records WHERE type = :type AND author = :author
       AND status = 'active' AND json IS NOT NULL ORDER BY seq DESC`,
    { type, author },
  );
}

export function trustView(records: RecordService, instance: string): TrustView {
  const author = instanceDid(instance);
  const agents = new Map<string, { role: string; validUntil: string; hash: string }>();
  for (const row of recordRows(records, RecordTypes.delegation.type, author)) {
    const body = (JSON.parse(row.json) as SignedRecord<string, BodyOf<'delegation'>>).body;
    const role = agentRoleFromDid(body.agent);
    if (!role || role === 'operator' || agents.has(role)) continue;
    agents.set(role, { role, validUntil: body.validUntil, hash: row.hash });
  }
  const witnesses = recordRows(records, RecordTypes.recognition.type, author)
    .map((row) => {
      const record = JSON.parse(row.json) as SignedRecord<string, BodyOf<'recognition'>>;
      return { record, hash: row.hash };
    })
    .filter(({ record }) => record.body.scopes.includes('witness'))
    .map(({ record, hash }) => ({
      instance: record.body.instance,
      name: records.instanceName(record.body.instance),
      since: record.createdAt,
      hash,
    }));
  const checkpoint = records.checkpoints(instance, 1)[0];
  return {
    instance,
    instanceName: records.instanceName(instance),
    cityKey: records.instanceSigner(instance).key,
    holders: HOLDERS,
    holdersNeeded: 3,
    operator: operatorStatus(records, instance),
    agents: [...agents.values()],
    witnesses,
    copies: COPIES,
    lastCheckpoint: checkpoint
      ? {
          seq: checkpoint.seq,
          hash: checkpoint.hash,
          issuedAt: checkpoint.issuedAt,
          count: checkpoint.count,
        }
      : null,
  };
}

// ------------------------------------------------------------------ federation

export interface FederationInstance {
  id: string;
  name: string;
  did: string;
  key: string;
  recognizes: { instance: string; name: string; scopes: string[]; hash: string; since: string }[];
  records: number;
  lastHour: number;
  /** Identities with a credential from another instance that wrote here in the last hour. */
  visitors: number;
  events: DisplayEvent[];
}

export interface FederationView {
  instances: FederationInstance[];
  exchanged: string[];
  notExchanged: string[];
}

export function federationView(records: RecordService): FederationView {
  const now = records.now();
  const recent = displayEvents(records, null, 80).events;
  const instances = records.config.instances.map((instance): FederationInstance => {
    const author = instanceDid(instance.id);
    const recognizes = recordRows(records, RecordTypes.recognition.type, author).map((row) => {
      const record = JSON.parse(row.json) as SignedRecord<string, BodyOf<'recognition'>>;
      return {
        instance: record.body.instance,
        name: records.instanceName(record.body.instance),
        scopes: record.body.scopes,
        hash: row.hash,
        since: record.createdAt,
      };
    });
    const counts = records.db.get<{ total: number; hour: number }>(
      `SELECT COUNT(*) AS total, SUM(CASE WHEN received_at > :since THEN 1 ELSE 0 END) AS hour
         FROM records WHERE instance = :instance`,
      { instance: instance.id, since: now - 3600_000 },
    ) ?? { total: 0, hour: 0 };
    // Authors writing here whose latest credential is from another instance only.
    const visitors = records.db.get<{ count: number }>(
      `SELECT COUNT(DISTINCT r.author) AS count FROM records r
         WHERE r.instance = :instance AND r.received_at > :since AND r.author LIKE 'did:demo:%'
           AND EXISTS (SELECT 1 FROM records c WHERE c.type = :credential AND c.subject = r.author
                        AND c.author != :self AND c.author LIKE 'did:demo:instance:%' AND c.status = 'active')
           AND NOT EXISTS (SELECT 1 FROM records c WHERE c.type = :credential AND c.subject = r.author
                        AND c.author = :self AND c.status = 'active')`,
      {
        instance: instance.id,
        since: now - 3600_000,
        credential: RecordTypes.credential.type,
        self: author,
      },
    ) ?? { count: 0 };
    return {
      id: instance.id,
      name: instance.name,
      did: author,
      key: records.instanceSigner(instance.id).key,
      recognizes,
      records: counts.total,
      lastHour: counts.hour ?? 0,
      visitors: visitors.count,
      events: recent.filter((event) => event.instance === instance.id).slice(-6),
    };
  });
  return {
    instances,
    exchanged: [
      'podepsané uznání: každé město zapsalo, že to druhé uznává (záznam recognition, rozsah identita a svědek)',
      'veřejný klíč města, kterým druhé město ověří potvrzení stupně',
      'potvrzení stupně občana čte druhé město ze záznamu, který podepsalo jeho domovské město',
    ],
    notExchanged: [
      'jméno, rok narození ani žádný osobní údaj',
      'soukromé zprávy a neveřejné záznamy',
      'otisky proti duplicitním účtům (v demu se nepočítají vůbec)',
      'seznam obyvatel: druhé město vidí jen toho, kdo k němu sám přijde',
    ],
  };
}

// ------------------------------------------------------------------ preflight

export type CheckStatus = 'ok' | 'warn' | 'fail';

export interface PreflightCheck {
  id: string;
  label: string;
  status: CheckStatus;
  detail: string;
}

export interface PreflightOptions {
  startedAt: number;
  presenterEnabled: boolean;
  env: NodeJS.ProcessEnv;
}

function ago(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 1) return 'před chvílí';
  if (minutes < 120) return `před ${minutes} min`;
  return `před ${Math.round(minutes / 60)} h`;
}

export function preflight(
  records: RecordService,
  store: PresentationStore,
  options: PreflightOptions,
): PreflightCheck[] {
  const now = records.now();
  const count = (type: string, extra = '') =>
    records.db.get<{ count: number }>(
      `SELECT COUNT(*) AS count FROM records WHERE type = :type AND status = 'active' ${extra}`,
      { type },
    )?.count ?? 0;
  const dataDir = records.config.dataDir;
  const manifestFile = dataDir ? join(dataDir, 'seed', 'manifest.json') : null;
  const manifest =
    manifestFile && existsSync(manifestFile)
      ? (JSON.parse(readFileSync(manifestFile, 'utf8')) as { generatedAt?: string })
      : null;
  const identities = count(RecordTypes.identity.type);
  const imported = records.db.all<{ json: string }>(
    `SELECT json FROM records WHERE type = :type AND status = 'active' AND json IS NOT NULL`,
    { type: RecordTypes.imported.type },
  );
  const realImported = imported.filter((row) => !row.json.includes('example.org')).length;
  const state = store.get();
  const operators = records.config.instances.map((i) => operatorStatus(records, i.id));
  const checkpoint = records.config.instances
    .map((i) => records.checkpoints(i.id, 1)[0])
    .filter((c) => !!c)
    .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt))[0];
  const env = options.env;
  const checks: PreflightCheck[] = [
    {
      id: 'server',
      label: 'Server',
      status: 'ok',
      detail: `Běží od ${new Date(options.startedAt).toLocaleString('cs-CZ', { timeZone: 'Europe/Prague' })}.`,
    },
    {
      id: 'seed',
      label: 'Smyšlený svět',
      status: identities >= 20 ? 'ok' : 'fail',
      detail:
        identities >= 20
          ? `${identities} identit${manifest?.generatedAt ? `, naplněno ${ago(now - Date.parse(manifest.generatedAt))}` : ''}.`
          : 'Databáze je skoro prázdná. Klepni na Reset, nebo spusť pnpm seed.',
    },
    {
      id: 'reset',
      label: 'Čas od resetu',
      status: state.resetAt && now - Date.parse(state.resetAt) < 6 * 3600_000 ? 'ok' : 'warn',
      detail: state.resetAt
        ? `Poslední reset ${ago(now - Date.parse(state.resetAt))}.`
        : 'Od spuštění serveru nikdo reset neudělal. Před prezentací ho udělej.',
    },
    {
      id: 'imported',
      label: 'Převzatý obsah webu města',
      status: realImported > 0 ? 'ok' : 'warn',
      detail:
        realImported > 0
          ? `${realImported} položek převzatého obsahu.`
          : 'Jen smyšlené zástupky. Skutečný obsah dá pnpm import:data na počítači s internetem.',
    },
    {
      id: 'ai',
      label: 'Medvěd (AI)',
      status: env.OPENAI_API_KEY?.trim() ? 'ok' : 'warn',
      detail: env.OPENAI_API_KEY?.trim()
        ? 'Klíč OpenAI je nastavený. Bez sítě Medvěd odpoví připravenými odpověďmi.'
        : 'Bez klíče OpenAI: Medvěd odpovídá jen připravenými odpověďmi.',
    },
    {
      id: 'push',
      label: 'Upozornění do telefonu',
      status: env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY ? 'ok' : 'warn',
      detail:
        env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY
          ? 'Klíče VAPID jsou nastavené.'
          : 'Bez klíčů VAPID se upozornění do telefonu neposílají, jen se ukážou v aplikaci.',
    },
    {
      id: 'map',
      label: 'Podklad mapy',
      status: env.MAP_TILE_URL ? 'ok' : 'warn',
      detail: env.MAP_TILE_URL
        ? 'Dlaždice mapy jsou nastavené (potřebují internet).'
        : 'Bez MAP_TILE_URL jsou mapy jen piny na prázdném pozadí.',
    },
    {
      id: 'operator',
      label: 'Pověření provozovatele',
      status: operators.every((o) => o.active) ? 'ok' : 'fail',
      detail: operators
        .map((o) => `${records.instanceName(o.instance)}: ${o.active ? 'platí' : 'odebrané'}`)
        .join(', '),
    },
    {
      id: 'checkpoint',
      label: 'Podepsané seznamy',
      status: checkpoint && now - Date.parse(checkpoint.issuedAt) < 10 * 60_000 ? 'ok' : 'warn',
      detail: checkpoint
        ? `Poslední seznam ${ago(now - Date.parse(checkpoint.issuedAt))}.`
        : 'Zatím žádný seznam. Vychází jednou za minutu, když přibyl záznam.',
    },
    {
      id: 'presenter',
      label: 'Kód přednášejícího',
      status: options.presenterEnabled ? 'ok' : 'fail',
      detail: options.presenterEnabled
        ? 'Nastavený (PRESENTER_CODE).'
        : 'Chybí PRESENTER_CODE, ovládání prezentace nejde použít.',
    },
    {
      id: 'devices',
      label: 'Telefony v místnosti',
      status: 'ok',
      detail: `${store.devicesInside()} zařízení má demo teď otevřené.`,
    },
  ];
  return checks;
}
