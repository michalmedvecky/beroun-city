import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { SENTINEL, type ItemSource, type StoreFile } from './types.js';

export async function writeStore<T>(
  file: string,
  name: string,
  recordType: StoreFile<T>['recordType'],
  items: T[],
  fetchedAt = new Date().toISOString(),
  source?: ItemSource,
): Promise<void> {
  await mkdir(dirname(file), { recursive: true });
  const content: StoreFile<T> = {
    _importedContent: SENTINEL,
    name,
    recordType,
    fetchedAt,
    ...(source ? { source } : {}),
    items,
  };
  await writeFile(file, `${JSON.stringify(content, null, 2)}\n`);
}

export async function readStore<T>(file: string): Promise<StoreFile<T> | null> {
  if (!existsSync(file)) return null;
  const parsed = JSON.parse(await readFile(file, 'utf8')) as StoreFile<T>;
  if (parsed._importedContent !== SENTINEL || !Array.isArray(parsed.items)) {
    throw new Error(`Soubor ${file} nemá tvar, který importér zapisuje.`);
  }
  return parsed;
}

/** Merges new items into the old ones by key: a re-run replaces, it never duplicates. */
export function mergeByKey<T>(old: T[], fresh: T[], key: (item: T) => string): T[] {
  const map = new Map<string, T>();
  for (const item of old) map.set(key(item), item);
  for (const item of fresh) map.set(key(item), item);
  return [...map.values()];
}

export async function listStores(dir: string): Promise<string[]> {
  if (!existsSync(dir)) return [];
  return (await readdir(dir)).filter((f) => f.endsWith('.json')).map((f) => join(dir, f));
}
