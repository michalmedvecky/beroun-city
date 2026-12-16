/**
 * Reading the feed: posts, stories, reactions, labels, appeals, takedowns,
 * the recipe and the context (friends, institutions) with live changes.
 */
import { RecordTypes, type BodyOf, type RecordItem } from '@beroun/records';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useIdentity } from '../../identity/useIdentity';
import { recordsClient } from '../../records/client';
import {
  CHILD_DEFAULT_RECIPE,
  DEFAULT_RECIPE,
  type FeedContext,
  type FeedItem,
  type InstitutionInfo,
  type LabelInfo,
  type Recipe,
} from './compose';

const T = RecordTypes;
const LIVE_TYPES = [
  T.post.type,
  T.story.type,
  T.reaction.type,
  T.label.type,
  T.appeal.type,
  T.takedown.type,
  T.retraction.type,
];

export type PostItem = FeedItem & { media: BodyOf<'post'>['media']; receivedAt: string };
export type StoryItem = FeedItem & {
  storyBody: BodyOf<'story'>;
};

export interface ReactionSummary {
  /** value -> number of people */
  counts: Record<string, number>;
  /** value -> hash of my reaction record (to take it back) */
  mine: Record<string, string>;
}

export interface Takedown {
  hash: string;
  subject: string;
  reason: string;
  createdAt: string;
}

export interface FeedData {
  loaded: boolean;
  error: string | null;
  posts: PostItem[];
  stories: StoryItem[];
  reactions: ReadonlyMap<string, ReactionSummary>;
  labels: ReadonlyMap<string, LabelInfo[]>;
  /** label hash -> appeal text */
  appeals: ReadonlyMap<string, string>;
  takedowns: Takedown[];
  /** Hash of the record to the hash it is known by in the records API (identity). */
  reload: () => void;
}

async function fetchAll(type: string, instance: string, max = 800): Promise<RecordItem[]> {
  const items: RecordItem[] = [];
  let cursor: string | undefined;
  while (items.length < max) {
    const page = await recordsClient.query({
      type,
      instance,
      limit: 200,
      ...(cursor ? { cursor } : {}),
    });
    items.push(...page.items);
    if (!page.cursor || page.items.length === 0) break;
    cursor = page.cursor;
  }
  return items;
}

function toFeedItem(item: RecordItem): FeedItem {
  const r = item.record;
  const body = r.body as BodyOf<'post'> & BodyOf<'story'>;
  return {
    hash: item.hash,
    author: r.author,
    actingFor: r.actingFor,
    createdAt: r.createdAt,
    expiresAt: r.expiresAt ?? null,
    body: {
      text: body.text,
      tags: (body as BodyOf<'post'>).tags,
      friendsOnly: (body as BodyOf<'post'>).friendsOnly,
      context: (body as BodyOf<'post'>).context,
      origin: (body as BodyOf<'post'>).origin,
    },
  };
}

interface Loaded {
  key: string;
  map: ReadonlyMap<string, RecordItem>;
  error: string | null;
}

/** Adds a record; a retraction by the author removes what it points to. */
function withRecord(
  map: ReadonlyMap<string, RecordItem>,
  item: RecordItem,
): ReadonlyMap<string, RecordItem> {
  const next = new Map(map);
  next.set(item.hash, item);
  if (item.record.$type === T.retraction.type) {
    const subject = (item.record.body as BodyOf<'retraction'>).subject;
    const target = next.get(subject);
    // Only the author can take a record back.
    if (target && target.record.author === item.record.author) next.delete(subject);
  }
  return next;
}

const NOTHING: Loaded = { key: '', map: new Map(), error: null };

/** All records of the feed in one instance, kept up to date over SSE. */
export function useFeedData(instance: string): FeedData {
  const { identity } = useIdentity();
  const [tick, setTick] = useState(0);
  const key = `${instance}|${tick}`;
  const [state, setState] = useState<Loaded>(NOTHING);

  useEffect(() => {
    let active = true;
    let ready = false;
    const early: RecordItem[] = [];
    const stop = recordsClient.subscribe({ type: LIVE_TYPES, instance }, (item) => {
      if (!ready) early.push(item);
      else setState((s) => (s.key === key ? { ...s, map: withRecord(s.map, item) } : s));
    });
    Promise.all(LIVE_TYPES.map((type) => fetchAll(type, instance)))
      .then((lists) => {
        if (!active) return;
        let map: ReadonlyMap<string, RecordItem> = new Map(
          lists.flat().map((item) => [item.hash, item]),
        );
        for (const item of early) map = withRecord(map, item);
        ready = true;
        setState({ key, map, error: null });
      })
      .catch((e: unknown) => {
        if (active)
          setState({ key, map: new Map(), error: e instanceof Error ? e.message : String(e) });
      });
    return () => {
      active = false;
      stop();
    };
  }, [instance, key]);

  const current = state.key === key ? state : null;
  const loaded = current !== null;
  const error = current?.error ?? null;

  return useMemo<FeedData>(() => {
    const posts: PostItem[] = [];
    const stories: StoryItem[] = [];
    const reactions = new Map<string, ReactionSummary>();
    const reactionSeen = new Set<string>();
    const labels = new Map<string, LabelInfo[]>();
    const appeals = new Map<string, string>();
    const takedowns: Takedown[] = [];
    const takenDown = new Set<string>();
    const all = current?.map.values() ?? [];
    for (const item of all) {
      if (item.record.$type === T.takedown.type) {
        const body = item.record.body as BodyOf<'takedown'>;
        takenDown.add(body.subject);
        takedowns.push({
          hash: item.hash,
          subject: body.subject,
          reason: body.reason,
          createdAt: item.record.createdAt,
        });
      }
    }
    for (const item of current?.map.values() ?? []) {
      const r = item.record;
      switch (r.$type) {
        case T.post.type:
          if (takenDown.has(item.hash)) break;
          posts.push({
            ...toFeedItem(item),
            media: (r.body as BodyOf<'post'>).media,
            receivedAt: item.receivedAt,
          });
          break;
        case T.story.type:
          if (takenDown.has(item.hash)) break;
          stories.push({ ...toFeedItem(item), storyBody: r.body as BodyOf<'story'> });
          break;
        case T.reaction.type: {
          const body = r.body as BodyOf<'reaction'>;
          const seenKey = `${body.subject}|${body.value}|${r.author}`;
          if (reactionSeen.has(seenKey)) break;
          reactionSeen.add(seenKey);
          const summary = reactions.get(body.subject) ?? { counts: {}, mine: {} };
          summary.counts[body.value] = (summary.counts[body.value] ?? 0) + 1;
          if (r.author === identity) summary.mine[body.value] = item.hash;
          reactions.set(body.subject, summary);
          break;
        }
        case T.label.type: {
          const body = r.body as BodyOf<'label'>;
          const list = labels.get(body.subject) ?? [];
          list.push({
            hash: item.hash,
            value: body.value as LabelInfo['value'],
            reason: body.reason,
            negates: body.negates,
            createdAt: r.createdAt,
          });
          labels.set(body.subject, list);
          break;
        }
        case T.appeal.type: {
          const body = r.body as BodyOf<'appeal'>;
          appeals.set(body.label, body.text);
          break;
        }
        default:
          break;
      }
    }
    return {
      loaded,
      error,
      posts,
      stories,
      reactions,
      labels,
      appeals,
      takedowns: takedowns.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      reload: () => setTick((n) => n + 1),
    };
  }, [current, loaded, error, identity]);
}

interface ContextResponse {
  institutions: InstitutionInfo[];
  tiers: Record<string, string>;
  friends: string[];
  friendsOfFriends: { identity: string; via: string }[];
}

export type BaseContext = Pick<
  FeedContext,
  'friends' | 'friendsOfFriends' | 'institutions' | 'tiers'
> & { loaded: boolean };

const EMPTY_CONTEXT: BaseContext = {
  friends: new Set(),
  friendsOfFriends: new Map(),
  institutions: new Map(),
  tiers: new Map(),
  loaded: false,
};

/** Friends, institutions and tiers from the server, refreshed when friendships or posts change. */
export function useFeedContext(instance: string, identity: string | null, refreshKey: number) {
  const [context, setContext] = useState<BaseContext>(EMPTY_CONTEXT);
  const [tick, setTick] = useState(0);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    let active = true;
    const query = new URLSearchParams({ instance, ...(identity ? { identity } : {}) });
    fetch(`/api/feed/context?${query.toString()}`, { credentials: 'same-origin' })
      .then((res) => (res.ok ? (res.json() as Promise<ContextResponse>) : Promise.reject()))
      .then((json) => {
        if (!active) return;
        setContext({
          friends: new Set(json.friends),
          friendsOfFriends: new Map(json.friendsOfFriends.map((f) => [f.identity, f.via])),
          institutions: new Map(json.institutions.map((i) => [i.id, i])),
          tiers: new Map(Object.entries(json.tiers)),
          loaded: true,
        });
      })
      .catch(() => active && setContext((c) => ({ ...c, loaded: true })));
    return () => {
      active = false;
    };
  }, [instance, identity, tick, refreshKey]);

  useEffect(
    () =>
      recordsClient.subscribe({ type: T.friendship.type }, () => {
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setTick((n) => n + 1), 300);
      }),
    [],
  );
  return context;
}

export interface RecipeState {
  recipe: Recipe;
  /** The recipe is set and locked by a parent. */
  locked: boolean;
  /** A recipe record exists (otherwise the default applies). */
  saved: boolean;
  setRecipe: (recipe: Recipe) => void;
  loaded: boolean;
}

interface ServerRecipe {
  key: string;
  recipe: Recipe;
  locked: boolean;
  saved: boolean;
}

/**
 * My recipe: latest of my own and the one a parent set for me. A locked recipe
 * of a parent wins and cannot be changed. Changes apply at once and are signed
 * and sent after a short pause.
 */
export function useRecipe(
  identity: string | null,
  instance: string,
  isChild: boolean,
  write: (recipe: Recipe) => Promise<unknown>,
): RecipeState {
  const fallback = isChild ? CHILD_DEFAULT_RECIPE : DEFAULT_RECIPE;
  const key = `${identity}|${instance}|${isChild}`;
  const [server, setServer] = useState<ServerRecipe | null>(null);
  const [draft, setDraft] = useState<{ key: string; recipe: Recipe } | null>(null);
  const pending = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const writeRef = useRef(write);
  useEffect(() => {
    writeRef.current = write;
  });

  useEffect(() => {
    if (!identity) return;
    let active = true;
    const load = async () => {
      const [own, parent] = await Promise.all([
        recordsClient.query({ type: T.recipe.type, author: identity, limit: 20 }),
        recordsClient.query({ type: T.recipe.type, subject: identity, limit: 20 }),
      ]);
      if (!active) return;
      const mine = own.items.find((i) => !(i.record.body as BodyOf<'recipe'>).forIdentity);
      const forMe = parent.items.find(
        (i) =>
          (i.record.body as BodyOf<'recipe'>).forIdentity === identity &&
          i.record.author !== identity,
      );
      const lockedBody = forMe?.record.body as BodyOf<'recipe'> | undefined;
      let pick: RecordItem | undefined = mine;
      if (forMe && (!mine || forMe.receivedAt > mine.receivedAt || lockedBody?.locked))
        pick = forMe;
      const body = pick?.record.body as BodyOf<'recipe'> | undefined;
      setServer({
        key,
        recipe: body
          ? { sources: body.sources as Recipe['sources'], order: body.order }
          : isChild
            ? CHILD_DEFAULT_RECIPE
            : DEFAULT_RECIPE,
        locked: !!(forMe && lockedBody?.locked),
        saved: !!body,
      });
    };
    void load().catch(
      () =>
        active &&
        setServer({
          key,
          recipe: isChild ? CHILD_DEFAULT_RECIPE : DEFAULT_RECIPE,
          locked: false,
          saved: false,
        }),
    );
    const stop = recordsClient.subscribe({ type: T.recipe.type }, (item) => {
      const body = item.record.body as BodyOf<'recipe'>;
      if (item.record.author === identity || body.forIdentity === identity) {
        if (!pending.current) void load();
      }
    });
    return () => {
      active = false;
      stop();
    };
  }, [identity, instance, isChild, key]);

  const setRecipe = useCallback(
    (recipe: Recipe) => {
      setDraft({ key, recipe });
      pending.current = true;
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        void writeRef
          .current(recipe)
          .catch(() => undefined)
          .finally(() => {
            pending.current = false;
          });
      }, 500);
    },
    [key],
  );

  const current = server?.key === key ? server : null;
  const mine = draft?.key === key ? draft.recipe : null;
  const locked = current?.locked ?? false;
  return {
    recipe: locked && current ? current.recipe : (mine ?? current?.recipe ?? fallback),
    locked,
    saved: current?.saved ?? false,
    setRecipe,
    loaded: current !== null,
  };
}

/** The parent's setting "hide labelled posts completely". Default: yes. */
export function useHideLabeled(identity: string | null, isChild: boolean): boolean {
  const [hide, setHide] = useState(true);
  useEffect(() => {
    if (!identity || !isChild) return;
    let active = true;
    recordsClient
      .query({ type: T.guardianSettings.type, subject: identity, limit: 1 })
      .then((page) => {
        const body = page.items[0]?.record.body as BodyOf<'guardianSettings'> | undefined;
        if (active && body) setHide(body.hideLabeled !== false);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [identity, isChild]);
  return hide;
}
