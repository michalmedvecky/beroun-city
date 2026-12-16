/** Helpers shared by the seed tests. */
import { looksLikePersonName } from '@beroun/import';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

export { looksLikePersonName };

/** Writes an import file in the shape the importer writes (for tests only, made-up content). */
export async function writeStoreForTests(file: string, items: unknown[]): Promise<void> {
  await mkdir(dirname(file), { recursive: true });
  await writeFile(
    file,
    JSON.stringify({
      _importedContent: 'PŘEVZATÝ OBSAH. Patří jen do data/, do gitu nikdy.',
      name: 'news',
      recordType: 'imported',
      fetchedAt: '2026-12-15T10:00:00.000Z',
      items,
    }),
  );
}
