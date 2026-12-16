/**
 * HTTP API of voting, mounted at /api/voting. Reads are public; taking a
 * ballot needs `Authorization: Signed <code>` (the identity). The vote itself
 * goes through the normal records API (`POST /api/records`) signed by a
 * one-time key, so that the server cannot tie it to a person by the signature.
 */
import { RecordTypes, type BodyOf, type RecordItem } from '@beroun/records';
import type { Context } from 'hono';
import type { ServerContext } from '../registry.js';
import { bad, forbidden, jsonBody, newApi, requireViewer, str } from '../identity/http.js';
import { institutionsOf } from '../identity/state.js';
import { blindSign, fromB64u, b64u } from './ballot.js';
import type { VotingConfig } from './config.js';
import {
  commitmentFor,
  computeResults,
  countBy,
  debtState,
  eligibilityOf,
  effectiveMinTier,
  institutionName,
  listPolls,
  listProposals,
  loadPoll,
  loadProposal,
  loadVotes,
  participantsOf,
  phaseOf,
  resultsGate,
  summarizeProposal,
  type PollView,
} from './model.js';
import { issuerKey } from './store.js';

const issuing = new Set<string>();

export function votingRoutes(ctx: ServerContext, config: VotingConfig) {
  const { records } = ctx;
  const api = newApi();

  async function optionalViewer(c: Context): Promise<string | null> {
    return c.req.header('authorization') ? (await requireViewer(c, records)).identity : null;
  }

  function summarizePoll(poll: PollView) {
    const now = records.now();
    const votes = countBy(records, RecordTypes.vote.type, poll.hash).total;
    const participants = participantsOf(records, poll.hash);
    const gate = resultsGate(poll.body, votes, now, config);
    const commitment = commitmentFor(records, poll.hash);
    const due = poll.body.respondBy ? Date.parse(poll.body.respondBy) : null;
    const body = poll.body;
    return {
      hash: poll.hash,
      instance: poll.instance,
      instanceName:
        records.config.instances.find((i) => i.id === poll.instance)?.name ?? poll.instance,
      title: body.title,
      question: body.question,
      kind: body.kind ?? 'other',
      mode: body.mode,
      points: body.points ?? null,
      options: body.options,
      eligibility: { ...body.eligibility, effectiveMinTier: effectiveMinTier(body) },
      opensAt: body.opensAt,
      closesAt: body.closesAt,
      resultsAt: body.resultsAt ?? null,
      respondBy: body.respondBy ?? null,
      institution: poll.institution
        ? { id: poll.institution, name: institutionName(records, poll.institution) }
        : null,
      phase: phaseOf(body, now),
      participants: participants.total,
      participantsByInstance: participants.byInstance,
      threshold: config.resultsThreshold,
      resultsVisible: gate.visible,
      resultsReason: gate.reason,
      // Below the threshold or before the time of results there is nothing here, not even a hint.
      results: gate.visible ? computeResults(body, loadVotes(records, poll.hash)) : null,
      commitment,
      debt: debtState(commitment, due, now),
      serverTime: new Date(now).toISOString(),
    };
  }

  api.get('/config', (c) =>
    c.json({
      resultsThreshold: config.resultsThreshold,
      proposalThreshold: config.proposalThreshold,
      proposalResponseSeconds: config.proposalResponseSeconds,
      serverTime: new Date(records.now()).toISOString(),
      note: 'Hodnoty z prostředí serveru (VOTING_RESULTS_THRESHOLD, PROPOSAL_SIGNATURE_THRESHOLD, PROPOSAL_RESPONSE_SECONDS).',
    }),
  );

  api.get('/polls', (c) => {
    const instance = c.req.query('instance') || undefined;
    return c.json({
      serverTime: new Date(records.now()).toISOString(),
      polls: listPolls(records, instance).map(summarizePoll),
    });
  });

  api.get('/weekly', (c) => {
    const instance = c.req.query('instance') ?? 'beroun';
    const weekly = listPolls(records, instance).filter(
      (p) => p.body.kind === 'weekly' && p.instance === instance,
    );
    const now = records.now();
    const open = weekly.find((p) => phaseOf(p.body, now) === 'open');
    const poll = open ?? weekly.find((p) => phaseOf(p.body, now) === 'closed') ?? weekly[0];
    return c.json({ poll: poll ? summarizePoll(poll) : null });
  });

  api.get('/polls/:hash', async (c) => {
    const poll = loadPoll(records, c.req.param('hash'));
    if (!poll) return c.json({ error: 'not_found', message: 'Tohle hlasování tu není.' }, 404);
    const viewer = await optionalViewer(c);
    return c.json({
      ...summarizePoll(poll),
      eligibilityForMe: viewer
        ? eligibilityOf(records, poll, viewer, c.req.query('instance') || undefined)
        : null,
    });
  });

  api.get('/polls/:hash/issuer', async (c) => {
    const poll = loadPoll(records, c.req.param('hash'));
    if (!poll) return c.json({ error: 'not_found', message: 'Tohle hlasování tu není.' }, 404);
    const instance = c.req.query('instance') ?? '';
    if (!poll.body.eligibility.instances.includes(instance)) throw bad('Neznámá obec pro lístek.');
    const key = await issuerKey(records, poll.hash, instance);
    return c.json({
      poll: poll.hash,
      instance,
      publicKey: key.publicJwk,
      algorithm: 'RSABSSA-SHA384-PSS-Deterministic (RFC 9474), RSA 2048',
    });
  });

  api.post('/polls/:hash/ballot', async (c) => {
    const viewer = await requireViewer(c, records);
    const poll = loadPoll(records, c.req.param('hash'));
    if (!poll) return c.json({ error: 'not_found', message: 'Tohle hlasování tu není.' }, 404);
    const body = await jsonBody(c);
    const blinded = fromB64u(str(body, 'blinded'));
    if (blinded.length < 128 || blinded.length > 600)
      throw bad('Zaslepený lístek nemá správnou délku.');
    const phase = phaseOf(poll.body, records.now());
    if (phase !== 'open') {
      throw forbidden(phase === 'upcoming' ? 'Hlasování ještě nezačalo.' : 'Hlasování skončilo.');
    }
    const lock = `${poll.hash}|${viewer.identity}`;
    if (issuing.has(lock)) throw forbidden('Lístek se právě vydává. Počkej chvilku.', 409);
    issuing.add(lock);
    try {
      const eligibility = eligibilityOf(
        records,
        poll,
        viewer.identity,
        typeof body.instance === 'string' ? body.instance : undefined,
      );
      if (!eligibility.eligible || !eligibility.instance) {
        throw forbidden(eligibility.reason, eligibility.alreadyIssued ? 409 : 403);
      }
      const instance = eligibility.instance;
      const key = await issuerKey(records, poll.hash, instance);
      // The issuer signs blind: it sees `blinded`, not the message inside.
      const signature = await blindSign(key.privateJwk, blinded);
      // Participation is public (who took a ballot), the choice is not.
      const item = await records.signAs(
        { agent: 'issuer' },
        'ballotIssuance',
        { poll: poll.hash, voter: viewer.identity },
        { instance },
      );
      return c.json({ instance, blindSignature: b64u(signature), issuance: item.hash }, 201);
    } finally {
      issuing.delete(lock);
    }
  });

  api.get('/polls/:hash/votes', (c) => {
    const poll = loadPoll(records, c.req.param('hash'));
    if (!poll) return c.json({ error: 'not_found', message: 'Tohle hlasování tu není.' }, 404);
    const votes = countBy(records, RecordTypes.vote.type, poll.hash).total;
    const gate = resultsGate(poll.body, votes, records.now(), config);
    const participants = participantsOf(records, poll.hash).total;
    if (!gate.visible) {
      return c.json({
        visible: false,
        reason: gate.reason,
        threshold: config.resultsThreshold,
        participants,
        votes: null,
      });
    }
    const list = loadVotes(records, poll.hash);
    return c.json({
      visible: true,
      reason: null,
      threshold: config.resultsThreshold,
      participants,
      poll: { hash: poll.hash, options: poll.body.options, mode: poll.body.mode },
      votes: list,
      results: computeResults(poll.body, list),
    });
  });

  api.get('/polls/:hash/receipt/:voteHash', (c) => {
    const poll = loadPoll(records, c.req.param('hash'));
    if (!poll) return c.json({ error: 'not_found', message: 'Tohle hlasování tu není.' }, 404);
    const hash = c.req.param('voteHash');
    const row = records.db.get<{ received_at: number }>(
      `SELECT received_at FROM records WHERE hash = :hash AND type = :type AND subject = :poll AND status = 'active'`,
      { hash, type: RecordTypes.vote.type, poll: poll.hash },
    );
    return c.json({
      found: !!row,
      receivedAt: row ? new Date(row.received_at).toISOString() : null,
    });
  });

  api.get('/proposals', async (c) => {
    const instance = c.req.query('instance') ?? 'beroun';
    const viewer = await optionalViewer(c);
    const items = listProposals(records, instance).map((p) =>
      summarizeProposal(records, p, config, viewer),
    );
    items.sort((a, b) => b.signatures - a.signatures || b.createdAt.localeCompare(a.createdAt));
    return c.json({
      serverTime: new Date(records.now()).toISOString(),
      threshold: config.proposalThreshold,
      proposals: items,
    });
  });

  api.get('/proposals/:hash', async (c) => {
    const proposal = loadProposal(records, c.req.param('hash'));
    if (!proposal) return c.json({ error: 'not_found', message: 'Tenhle návrh tu není.' }, 404);
    return c.json(summarizeProposal(records, proposal, config, await optionalViewer(c)));
  });

  /** Debts and kept promises by institution: what the city owes an answer to. */
  api.get('/debts', (c) => {
    const instance = c.req.query('instance') ?? 'beroun';
    const now = records.now();
    interface Entry {
      kind: 'poll' | 'proposal';
      hash: string;
      title: string;
      due: string;
      state: 'open' | 'overdue' | 'fulfilled';
      commitment: ReturnType<typeof commitmentFor>;
    }
    const groups = new Map<string, { id: string; name: string; entries: Entry[] }>();
    const group = (id: string | null) => {
      const key = id ?? `instance:${instance}`;
      let found = groups.get(key);
      if (!found) {
        const name =
          institutionName(records, id) ??
          `Radnice (${records.config.instances.find((i) => i.id === instance)?.name ?? instance})`;
        found = { id: key, name, entries: [] };
        groups.set(key, found);
      }
      return found;
    };
    for (const poll of listPolls(records, instance)) {
      if (poll.instance !== instance || !poll.body.respondBy) continue;
      const commitment = commitmentFor(records, poll.hash);
      const state = debtState(commitment, Date.parse(poll.body.respondBy), now);
      if (state === 'none') continue;
      group(poll.institution).entries.push({
        kind: 'poll',
        hash: poll.hash,
        title: poll.body.title,
        due: poll.body.respondBy,
        state,
        commitment,
      });
    }
    for (const proposal of listProposals(records, instance)) {
      const summary = summarizeProposal(records, proposal, config, null);
      if (!summary.answerBy || summary.debt === 'none') continue;
      group(summary.owner?.id ?? null).entries.push({
        kind: 'proposal',
        hash: summary.hash,
        title: summary.title,
        due: summary.answerBy,
        state: summary.debt,
        commitment: summary.commitment,
      });
    }
    // Institutions that exist but owe nothing still show up when they have kept promises.
    const institutions = [...groups.values()].map((g) => ({
      id: g.id,
      name: g.name,
      overdue: g.entries.filter((e) => e.state === 'overdue').length,
      open: g.entries.filter((e) => e.state === 'open').length,
      fulfilled: g.entries.filter((e) => e.state === 'fulfilled').length,
      done: g.entries.filter((e) => e.commitment?.status === 'done').length,
      entries: g.entries.sort((a, b) => a.due.localeCompare(b.due)),
    }));
    institutions.sort((a, b) => b.overdue - a.overdue || a.name.localeCompare(b.name, 'cs'));
    return c.json({ serverTime: new Date(now).toISOString(), institutions });
  });

  /** Polls and proposals an institution should answer: for the clerk's workplace. */
  api.get('/institutions/:id', (c) => {
    const id = c.req.param('id');
    const found = institutionsOf(records, c.req.query('instance') ?? 'beroun').find(
      (i) => i.id === id,
    );
    if (!found) return c.json({ error: 'not_found', message: 'Tahle instituce tu není.' }, 404);
    return c.json({ id, name: found.body.name, kind: found.body.kind });
  });

  return api;
}

export type { BodyOf, RecordItem };
