/**
 * Builds the fictional world in the record service. Times are relative to the
 * moment of the call (`service.now()`), so "tomorrow's event" is always tomorrow.
 */
import { seedCommunity } from './community.js';
import { seedHours } from './hours.js';
import { seedFriendships, seedIdentities } from './identities.js';
import { buildManifest, type SeedManifest } from './manifest.js';
import { seedMarket } from './market.js';
import type { SeedPhoto } from './photos.js';
import { seedPlaceholders, type PlaceholderKind } from './placeholders.js';
import { seedSocial } from './social.js';
import { seedTownHall } from './townhall.js';
import { seedVoting } from './voting.js';
import { World, type WorldService } from './world.js';

export interface SeedOptions {
  /** Kinds of imported content for which to add made-up placeholders (the real import is missing). */
  placeholders?: readonly PlaceholderKind[];
  /** Real photographs for the image slots; a missing one keeps the drawn illustration. */
  photos?: readonly (SeedPhoto | null)[];
}

export async function seedWorld(
  service: WorldService,
  options: SeedOptions = {},
): Promise<SeedManifest> {
  const w = new World(service, service.now());
  await w.prepare();
  await w.uploadImages(options.photos);
  await seedIdentities(w);
  const friends = await seedFriendships(w);
  await seedSocial(w);
  await seedMarket(w, friends);
  await seedCommunity(w, friends);
  await seedHours(w);
  await seedTownHall(w);
  await seedVoting(w);
  if (options.placeholders?.length) await seedPlaceholders(w, options.placeholders);
  // Records are valid from the checkpoint; issue it right away.
  await service.createCheckpoints();
  return buildManifest(w);
}
