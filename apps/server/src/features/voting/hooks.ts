/**
 * Checks done when a record of voting arrives (ingest hooks): the rules of a
 * poll, the ballot of a vote, one signature per person, the right of an
 * institution to answer. Records written by server tools (the seed) skip the
 * checks that need a real ballot: the hook gets `internal: true` for them.
 */
import { RecordError, RecordTypes, tierRank, type BodyOf } from '@beroun/records';
import type { ServerContext } from '../registry.js';
import { institutionsOf } from '../identity/state.js';
import { forbidden } from '../identity/http.js';
import { parseBallot, verifyBallot } from './ballot.js';
import { issuerKey, spendBallot } from './store.js';
import {
  VOTING_FLOOR,
  listPolls,
  loadPoll,
  loadProposal,
  phaseOf,
  signaturesOf,
  type PollBody,
} from './model.js';

const WEEK_MS = 8 * 24 * 3600 * 1000;

function overlaps(a: PollBody, b: PollBody): boolean {
  return (
    Date.parse(a.opensAt) < Date.parse(b.closesAt) && Date.parse(b.opensAt) < Date.parse(a.closesAt)
  );
}

export function installHooks(ctx: ServerContext): void {
  const { records } = ctx;
  const known = new Set(records.config.instances.map((i) => i.id));

  records.addIngestHook(RecordTypes.poll.type, ({ record, hash, internal }) => {
    if (internal) return;
    const body = record.body as PollBody;
    const opens = Date.parse(body.opensAt);
    const closes = Date.parse(body.closesAt);
    if (closes <= opens) throw forbidden('Hlasování musí končit později, než začíná.');
    if (body.respondBy && Date.parse(body.respondBy) < closes) {
      throw forbidden('Instituce odpoví nejdřív po konci hlasování.');
    }
    if (!body.respondBy) {
      throw forbidden(
        'Napiš, do kdy instituce odpoví. Ke každému hlasování patří „co s tím uděláme“.',
      );
    }
    if (body.resultsAt && Date.parse(body.resultsAt) < closes && body.kind !== 'weekly') {
      throw forbidden('Výsledek se nezveřejní dřív, než hlasování skončí.');
    }
    if (tierRank(body.eligibility.minTier) < tierRank(VOTING_FLOOR)) {
      throw forbidden(
        'Hlasovat smí nejméně ten, kdo bydlí v obci. Anonymní identita a návštěvník nehlasují.',
      );
    }
    for (const instance of body.eligibility.instances) {
      if (!known.has(instance)) throw forbidden(`Neznámá instance: ${instance}.`);
    }
    if (!body.eligibility.instances.includes(record.instance)) {
      throw forbidden('Hlasování musí patřit do instance, která v něm hlasuje.');
    }
    if (body.mode === 'points' && !body.points)
      throw forbidden('Rozdělování bodů chce počet bodů.');
    if (body.kind === 'youthBudget' && !body.eligibility.ageGroups?.length) {
      throw forbidden('Mládežnický rozpočet musí mít věkové skupiny.');
    }
    if (body.kind === 'regional' && body.eligibility.instances.length < 2) {
      throw forbidden('Regionální hlasování patří aspoň dvěma obcím.');
    }
    if (new Set(body.options.map((o) => o.id)).size !== body.options.length) {
      throw forbidden('Možnosti mají mít různá označení.');
    }
    if (body.kind === 'weekly') {
      if (closes - opens > WEEK_MS) throw forbidden('Otázka týdne trvá nejvýš týden.');
      const clash = listPolls(records, record.instance).find(
        (p) =>
          p.hash !== hash &&
          p.instance === record.instance &&
          p.body.kind === 'weekly' &&
          overlaps(p.body, body),
      );
      if (clash) {
        throw forbidden(
          `Otázka týdne je v téhle obci jen jedna. Ve stejné době už běží: „${clash.body.title}“.`,
        );
      }
    }
  });

  records.addIngestHook(RecordTypes.vote.type, async ({ record, now, internal }) => {
    if (internal) return;
    const body = record.body as BodyOf<'vote'>;
    const poll = loadPoll(records, body.poll);
    if (!poll) throw forbidden('Tohle hlasování tu není.');
    const phase = phaseOf(poll.body, now);
    if (phase !== 'open') {
      throw forbidden(phase === 'upcoming' ? 'Hlasování ještě nezačalo.' : 'Hlasování skončilo.');
    }
    const ballot = parseBallot(body.ballot);
    if (!ballot) throw forbidden('Lístek nemá správný tvar. Vyzvedni si nový.');
    if (ballot.instance !== record.instance) {
      throw forbidden('Instance hlasu nesedí s instancí lístku.');
    }
    if (!poll.body.eligibility.instances.includes(ballot.instance)) {
      throw forbidden('Lístek patří obci, která v tomhle hlasování nehlasuje.');
    }
    // Choices must fit the mode of the poll.
    const options = new Set(poll.body.options.map((o) => o.id));
    const picked = body.choices.map((c) => c.option);
    if (new Set(picked).size !== picked.length || picked.some((id) => !options.has(id))) {
      throw forbidden('Hlas obsahuje neznámou nebo opakovanou možnost.');
    }
    if (poll.body.mode === 'single' && picked.length !== 1) {
      throw forbidden('V téhle otázce se vybírá jedna možnost.');
    }
    if (poll.body.mode === 'points') {
      const sum = body.choices.reduce((total, c) => total + (c.points ?? 0), 0);
      if (sum > (poll.body.points ?? 0) || sum < 1) {
        throw forbidden(`Rozděl nejvýš ${poll.body.points} bodů, aspoň jeden.`);
      }
    } else if (body.choices.some((c) => c.points !== undefined)) {
      throw forbidden('Body se tu nerozdělují.');
    }
    const key = await issuerKey(records, poll.hash, ballot.instance);
    if (!(await verifyBallot(key.publicJwk, ballot))) {
      throw forbidden('Lístek nemá platné razítko vydavatele.');
    }
    if (!spendBallot(records, poll.hash, ballot.token)) {
      throw forbidden('Tenhle lístek už byl použitý.');
    }
  });

  records.addIngestHook(RecordTypes.proposalSignature.type, ({ record, internal }) => {
    if (internal) return;
    const body = record.body as BodyOf<'proposalSignature'>;
    const proposal = loadProposal(records, body.proposal);
    if (!proposal) throw forbidden('Tenhle návrh tu není.');
    if (proposal.author === record.author) {
      throw forbidden('Svůj vlastní návrh nepodepisuješ, ten už je tvůj.');
    }
    if (proposal.instance !== record.instance) {
      throw forbidden('Návrh podporují lidé z obce, které patří.');
    }
    if (signaturesOf(records, proposal.hash).some((s) => s.author === record.author)) {
      throw new RecordError('duplicate', 'Tenhle návrh už jsi podpořil(a).', [], 409);
    }
  });

  records.addIngestHook(RecordTypes.commitment.type, ({ record, internal }) => {
    if (internal) return;
    const body = record.body as BodyOf<'commitment'>;
    if (!record.actingFor) throw forbidden('Závazek píše instituce, ne jednotlivec.');
    const poll = loadPoll(records, body.subject);
    if (poll) {
      if (poll.institution && poll.institution !== record.actingFor) {
        throw forbidden('Na hlasování odpovídá instituce, která ho vyhlásila.');
      }
      return;
    }
    const proposal = loadProposal(records, body.subject);
    if (!proposal) throw forbidden('Závazek se připojuje k hlasování nebo k návrhu občanů.');
    const mine = institutionsOf(records, proposal.instance).some((i) => i.id === record.actingFor);
    if (!mine) throw forbidden('Na návrh odpovídá instituce z téže obce.');
  });
}
