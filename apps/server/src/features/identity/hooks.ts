/**
 * Checks of record types that belong to identity: friend codes, parent
 * settings and the parent's recipe for a child. They run when a record is
 * received (ingest hooks), on top of the common checks of package 02.
 */
import { CodeError, RecordTypes, verifySignedCode, type BodyOf } from '@beroun/records';
import type { ServerContext } from '../registry.js';
import { CODE_KINDS, type PersonCodeData } from './codes.js';
import { forbidden } from './http.js';
import { guardianOf, latestCredential } from './state.js';
import { touchIdentity } from './directory.js';
import { RecordError } from '@beroun/records';

export function installHooks(ctx: ServerContext): void {
  const { records } = ctx;

  records.addIngestHook(RecordTypes.friendship.type, async ({ record, now }) => {
    const body = record.body as BodyOf<'friendship'>;
    if (body.friend === record.author) throw forbidden('Sám se sebou kámoš nebudeš.');
    if (!records.identityExists(body.friend)) throw forbidden('Tenhle kámoš tu neexistuje.');
    let verified;
    try {
      verified = await verifySignedCode<PersonCodeData>(body.code, {
        kind: CODE_KINDS.friend,
        now,
      });
    } catch (error) {
      if (error instanceof CodeError) {
        throw forbidden(`Kód kámoše neprošel: ${error.message}`);
      }
      throw error;
    }
    const issuer = records.keyRow(verified.key);
    if (!issuer || issuer.revoked_at !== null || issuer.identity !== verified.data?.identity) {
      throw forbidden('Kód kámoše je podvržený: klíč nepatří k identitě v kódu.');
    }
    // The code is the friend's (scanning) or the author's own (accepting a scan).
    if (issuer.identity !== body.friend && issuer.identity !== record.author) {
      throw forbidden('Kód patří někomu jinému než kámošovi, kterého přidáváš.');
    }
  });

  records.addIngestHook(RecordTypes.guardianSettings.type, ({ record }) => {
    const body = record.body as BodyOf<'guardianSettings'>;
    if (guardianOf(records, body.child, record.instance) !== record.author) {
      throw forbidden('Nastavovat smí jen rodič, který dítě potvrdil.');
    }
  });

  records.addIngestHook(RecordTypes.recipe.type, ({ record }) => {
    const body = record.body as BodyOf<'recipe'>;
    const target = body.forIdentity;
    if (target && target !== record.author) {
      if (guardianOf(records, target, record.instance) !== record.author) {
        throw forbidden('Recept pro dítě smí podepsat jen jeho rodič.');
      }
      return;
    }
    // A child cannot replace a recipe that the parent locked.
    const guardian = guardianOf(records, record.author, record.instance);
    if (!guardian) return;
    const locked = records.db.get<{ json: string }>(
      `SELECT json FROM records WHERE type = :type AND subject = :child AND author = :guardian
         AND status = 'active' AND json IS NOT NULL ORDER BY seq DESC LIMIT 1`,
      { type: RecordTypes.recipe.type, child: record.author, guardian },
    );
    if (locked && (JSON.parse(locked.json) as { body: BodyOf<'recipe'> }).body.locked) {
      throw new RecordError(
        'forbidden',
        'Rodič ti zamkl, co vidíš ve feedu. Změnit to může jen on.',
        [],
        403,
      );
    }
  });

  // Use of an identity: every record it writes counts.
  records.onRecord((item) => {
    if (
      item.record.author.startsWith('did:demo:') &&
      !item.record.author.startsWith('did:demo:instance:') &&
      !item.record.author.startsWith('did:demo:agent:')
    ) {
      touchIdentity(ctx, item.record.author);
    }
  });
}

/** Tier of the credential holder is `anonymous` in every instance. */
export function isAnonymousEverywhere(ctx: ServerContext, identity: string): boolean {
  return ctx.records.config.instances.every(
    (instance) =>
      ctx.records.effectiveTier(identity, instance.id).tier === 'anonymous' &&
      !latestCredential(ctx.records, identity, instance.id),
  );
}
