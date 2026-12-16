/**
 * Load test: pretends a room of phones (default 30). Each phone has its own key and
 * identity, holds one live connection, writes posts, uploads photos and reads lists.
 * Measures how long writes take and how long a post needs to reach the other phones.
 *
 *   pnpm load --url http://localhost:8787 --code <access code> [--phones 30] [--seconds 60] [--photo-share 0.2] [--out result.json]
 *
 * It leaves its posts in the database. Run it against a throwaway data folder, never
 * against the demo before a presentation. Other addresses than localhost need --force.
 */
import { writeFileSync } from 'node:fs';
import { isLocal, parseArgs, percentile } from './args.js';
import { Phone, fakePhoto } from './phone.js';

const args = parseArgs(process.argv.slice(2));
const base = (args.get('url') ?? process.env.LOAD_URL ?? 'http://localhost:8787').replace(
  /\/$/,
  '',
);
const code = args.get('code') ?? process.env.DEMO_ACCESS_CODE ?? '';
const phoneCount = Number(args.get('phones') ?? 30);
const seconds = Number(args.get('seconds') ?? 60);
const photoShare = Number(args.get('photo-share') ?? 0.2);
const everyMs = Number(args.get('every-ms') ?? 4000);
const photoBytes = Number(args.get('photo-bytes') ?? 400_000);
const limits = { writeP95Ms: Number(args.get('max-write-p95-ms') ?? 500) };

if (!code) throw new Error('Chybí přístupový kód (--code nebo DEMO_ACCESS_CODE).');
if (!isLocal(base) && !args.has('force')) {
  throw new Error(
    `${base} není místní adresa. Zátěž nechává záznamy; přidej --force, když to myslíš vážně.`,
  );
}

const runId = Math.random().toString(36).slice(2, 8);
const stats = {
  write: [] as number[],
  upload: [] as number[],
  read: [] as number[],
  propagate: [] as number[],
  errors: new Map<string, number>(),
  posts: 0,
  uploads: 0,
  reads: 0,
  streamDrops: 0,
};
const sentAt = new Map<string, number>();
const received = new Map<string, number>();
const noteError = (what: string) => stats.errors.set(what, (stats.errors.get(what) ?? 0) + 1);

console.log(`Zátěž ${runId}: ${phoneCount} telefonů, ${seconds} s, proti ${base}`);
const phones = Array.from({ length: phoneCount }, (_, i) => new Phone(base, code, i + 1));
const setupStarted = performance.now();
for (let i = 0; i < phones.length; i += 10) {
  await Promise.all(phones.slice(i, i + 10).map((phone) => phone.start()));
}
console.log(`  telefony vstoupily za ${Math.round(performance.now() - setupStarted)} ms`);

const stop = new AbortController();
const markerPattern = new RegExp(`load ${runId} (\\d+) (\\d+)`);
for (const phone of phones) {
  const open = async () => {
    for (;;) {
      try {
        await phone.listen((data, at) => {
          const match = markerPattern.exec(data);
          if (!match) return;
          const key = `${match[1]}:${match[2]}`;
          received.set(key, (received.get(key) ?? 0) + 1);
          const sent = sentAt.get(key);
          if (sent !== undefined && Number(match[1]) !== phone.index)
            stats.propagate.push(at - sent);
        }, stop.signal);
        if (stop.signal.aborted) return;
        stats.streamDrops += 1;
      } catch (error) {
        if (stop.signal.aborted) return;
        noteError(`stream: ${(error as Error).message}`);
        stats.streamDrops += 1;
      }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  };
  void open();
}
// Give the live connections a moment to open before the writing starts.
await new Promise((resolve) => setTimeout(resolve, 2000));
const connected = phones.length;

const end = Date.now() + seconds * 1000;
await Promise.all(
  phones.map(async (phone) => {
    await new Promise((resolve) => setTimeout(resolve, Math.random() * everyMs));
    for (let seq = 1; Date.now() < end; seq++) {
      const key = `${phone.index}:${seq}`;
      try {
        const media: { hash: string; mimeType: string; size: number }[] = [];
        if (Math.random() < photoShare) {
          const photo = await phone.request('POST', '/api/files', {
            bytes: fakePhoto(photoBytes, phone.index * 1000 + seq),
            mime: 'image/png',
          });
          stats.upload.push(photo.ms);
          if (photo.status !== 201) noteError(`upload ${photo.status}`);
          else {
            stats.uploads += 1;
            const info = photo.body as { hash: string; mimeType: string; size: number };
            media.push({ hash: info.hash, mimeType: info.mimeType, size: info.size });
          }
        }
        sentAt.set(key, Date.now());
        const written = await phone.create('post', {
          text: `load ${runId} ${phone.index} ${seq} Ahoj z místnosti`,
          ...(media.length ? { media } : {}),
        });
        stats.write.push(written.ms);
        if (written.status !== 201) {
          noteError(`post ${written.status}`);
          sentAt.delete(key);
        } else stats.posts += 1;
        const read = await phone.request('GET', '/api/records?type=city.beroun.feed.post&limit=20');
        stats.read.push(read.ms);
        stats.reads += 1;
        if (read.status !== 200) noteError(`read ${read.status}`);
      } catch (error) {
        noteError(`request: ${(error as Error).message}`);
      }
      await new Promise((resolve) => setTimeout(resolve, everyMs * (0.6 + Math.random() * 0.8)));
    }
  }),
);
await new Promise((resolve) => setTimeout(resolve, 3000)); // late deliveries
stop.abort();

// Every post goes to every phone with an open stream, its author included.
let missing = 0;
for (const key of sentAt.keys()) missing += Math.max(0, connected - (received.get(key) ?? 0));

const summary = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return {
    n: sorted.length,
    p50: Math.round(percentile(sorted, 50)),
    p95: Math.round(percentile(sorted, 95)),
    p99: Math.round(percentile(sorted, 99)),
    max: Math.round(sorted[sorted.length - 1] ?? 0),
  };
};
const result = {
  url: base,
  phones: phoneCount,
  seconds,
  posts: stats.posts,
  uploads: stats.uploads,
  reads: stats.reads,
  writeMs: summary(stats.write),
  uploadMs: summary(stats.upload),
  readMs: summary(stats.read),
  propagationMs: summary(stats.propagate),
  streamDrops: stats.streamDrops,
  missingDeliveries: missing,
  errors: Object.fromEntries(stats.errors),
};
console.log(JSON.stringify(result, null, 2));
if (args.has('out')) writeFileSync(args.get('out') as string, JSON.stringify(result, null, 2));

const errorCount = [...stats.errors.values()].reduce((a, b) => a + b, 0);
const problems: string[] = [];
if (errorCount) problems.push(`${errorCount} chyb`);
if (result.writeMs.p95 > limits.writeP95Ms) problems.push(`zápis p95 ${result.writeMs.p95} ms`);
if (missing) problems.push(`${missing} nedoručených živých změn`);
if (!stats.posts) problems.push('nic se nezapsalo');
console.log(problems.length ? `SELHALO: ${problems.join(', ')}` : 'PROŠLO');
process.exit(problems.length ? 1 : 0);
