/**
 * Composing the feed from a recipe. Pure functions, no network and no React:
 * the same input always gives the same feed. The client calls them with the
 * records it read, so that switching a source changes the feed at once.
 */
/** Same values as the known values of `recipe.sources` (the schema type is open text). */
export type SourceId =
  | 'city'
  | 'cityOrgs'
  | 'clubs'
  | 'businesses'
  | 'friends'
  | 'friendsOfFriends'
  | 'imported'
  | 'tourists';
export type Order = 'newest' | 'endingSoon';
export type LabelValue =
  'ok' | 'hide' | 'political' | 'notForKids' | 'insult' | 'threat' | 'nudity' | 'spam';

export const SOURCE_IDS: readonly SourceId[] = [
  'city',
  'cityOrgs',
  'clubs',
  'businesses',
  'friends',
  'friendsOfFriends',
  'imported',
  'tourists',
];

export interface Recipe {
  sources: SourceId[];
  order: Order;
}

export const DEFAULT_RECIPE: Recipe = { sources: [...SOURCE_IDS], order: 'newest' };
/** What a child gets until the parent sets a recipe. */
export const CHILD_DEFAULT_RECIPE: Recipe = {
  sources: ['city', 'cityOrgs', 'clubs', 'friends'],
  order: 'newest',
};

export const TABS = ['all', 'city', 'events', 'friends', 'tourists'] as const;
export type Tab = (typeof TABS)[number];

export interface InstitutionInfo {
  id: string;
  name: string;
  kind: string;
  parent: string | null;
}

/** A post or story reduced to what composing needs. */
export interface FeedItem {
  hash: string;
  author: string;
  actingFor?: string | undefined;
  createdAt: string;
  /** ISO time or null when it does not expire. */
  expiresAt: string | null;
  body: {
    text?: string | undefined;
    tags?: string[] | undefined;
    friendsOnly?: boolean | undefined;
    context?: string | undefined;
    origin?: { name: string; url: string } | undefined;
  };
}

export interface LabelInfo {
  hash: string;
  value: LabelValue;
  reason?: string | undefined;
  negates?: string | undefined;
  createdAt: string;
}

export interface FeedContext {
  me: string | null;
  friends: ReadonlySet<string>;
  /** Friend of friend -> the friend in between. */
  friendsOfFriends: ReadonlyMap<string, string>;
  institutions: ReadonlyMap<string, InstitutionInfo>;
  /** Tier of authors in the instance. */
  tiers: ReadonlyMap<string, string>;
  /** Moderation labels by the hash of the labelled record. */
  labels: ReadonlyMap<string, readonly LabelInfo[]>;
  /** The reader is a child account. */
  isChild: boolean;
  /** Labelled posts are hidden from a child completely (parent's setting). */
  hideLabeled: boolean;
  now: number;
}

/** Why a post is in the feed: source and who it is about, for the sentence. */
export interface Why {
  source: SourceId | 'own';
  /** Name of the institution, when the post is institution's. */
  institution?: string | undefined;
  /** The friend in between, for friends of friends. */
  via?: string | undefined;
}

export const WARN_LABELS: readonly LabelValue[] = [
  'hide',
  'political',
  'insult',
  'threat',
  'nudity',
  'spam',
];

export type Visibility =
  { kind: 'shown' } | { kind: 'warned'; label: LabelInfo } | { kind: 'hidden'; label: LabelInfo };

/** Labels that count now: not negated by a later label. */
export function activeLabels(all: readonly LabelInfo[] | undefined): LabelInfo[] {
  if (!all?.length) return [];
  const negated = new Set(all.map((l) => l.negates).filter((h): h is string => !!h));
  return all
    .filter((l) => !negated.has(l.hash) && !l.negates)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** The label that decides how a record is shown, or null (no label, or only "ok"). */
export function decidingLabel(all: readonly LabelInfo[] | undefined): LabelInfo | null {
  const active = activeLabels(all).filter((l) => l.value !== 'ok');
  if (!active.length) return null;
  return (
    active.find((l) => WARN_LABELS.includes(l.value)) ?? (active[active.length - 1] as LabelInfo)
  );
}

/**
 * How a record with labels is shown. Adults: behind a notice with the reason,
 * it can be unfolded. `notForKids` is only a tag for adults. Children: hidden
 * completely when the parent allows it (default), otherwise behind the notice.
 * The author always sees the record, with the label (see PostCard).
 */
export function visibilityOf(hash: string, ctx: FeedContext): Visibility {
  const label = decidingLabel(ctx.labels.get(hash));
  if (!label) return { kind: 'shown' };
  if (ctx.isChild) {
    return ctx.hideLabeled ? { kind: 'hidden', label } : { kind: 'warned', label };
  }
  if (label.value === 'notForKids') return { kind: 'shown' };
  return { kind: 'warned', label };
}

/** Institution kind to the recipe source. */
export function institutionSource(inst: InstitutionInfo | undefined): SourceId {
  if (!inst) return 'clubs';
  switch (inst.kind) {
    case 'office':
    case 'department':
      return 'city';
    case 'school':
    case 'library':
    case 'museum':
      return 'cityOrgs';
    case 'business':
      return 'businesses';
    case 'club':
      return 'clubs';
    default:
      // Other (e.g. the culture centre): not a club and not a business, so a city organisation.
      return 'cityOrgs';
  }
}

export function isImported(item: FeedItem): boolean {
  return !!item.body.origin || !!item.body.tags?.some((t) => t.toLowerCase() === 'brana');
}

/** Where a post comes from. Null: nobody the reader chose (a stranger). */
export function whyOf(item: FeedItem, ctx: FeedContext): Why | null {
  if (ctx.me && item.author === ctx.me && !item.actingFor) return { source: 'own' };
  if (isImported(item)) return { source: 'imported' };
  if (item.actingFor) {
    const inst = ctx.institutions.get(item.actingFor);
    return { source: institutionSource(inst), institution: inst?.name ?? 'instituce' };
  }
  if (ctx.friends.has(item.author)) return { source: 'friends' };
  const via = ctx.friendsOfFriends.get(item.author);
  if (via) return { source: 'friendsOfFriends', via };
  const tier = ctx.tiers.get(item.author);
  if (tier === 'anonymous' || tier === 'visitor') return { source: 'tourists' };
  return null;
}

export function isEvent(item: FeedItem): boolean {
  const context = item.body.context?.toLowerCase() ?? '';
  return context.startsWith('akce') || !!item.body.tags?.some((t) => t.toLowerCase() === 'akce');
}

export function inTab(tab: Tab, item: FeedItem, why: Why): boolean {
  switch (tab) {
    case 'all':
      return true;
    case 'city':
      return why.source === 'city' || why.source === 'cityOrgs';
    case 'events':
      return isEvent(item);
    case 'friends':
      return why.source === 'friends' || why.source === 'friendsOfFriends';
    case 'tourists':
      return why.source === 'tourists';
  }
}

export interface FeedEntry<T extends FeedItem = FeedItem> {
  item: T;
  why: Why;
  visibility: Visibility;
}

export function isExpired(item: FeedItem, now: number): boolean {
  return item.expiresAt !== null && Date.parse(item.expiresAt) <= now;
}

/**
 * Composes a feed: only enabled sources (own posts always), no expired items,
 * "friends only" posts just for friends and the author, the tab as a filter on
 * top, and the order of the recipe. Children never see hidden items.
 */
export function composeFeed<T extends FeedItem>(
  items: readonly T[],
  recipe: Recipe,
  ctx: FeedContext,
  tab: Tab = 'all',
): FeedEntry<T>[] {
  const enabled = new Set<string>(recipe.sources);
  const out: FeedEntry<T>[] = [];
  for (const item of items) {
    if (isExpired(item, ctx.now)) continue;
    const why = whyOf(item, ctx);
    if (!why) continue;
    if (why.source !== 'own' && !enabled.has(why.source)) continue;
    if (item.body.friendsOnly && why.source !== 'own' && !ctx.friends.has(item.author)) continue;
    if (!inTab(tab, item, why)) continue;
    const visibility = visibilityOf(item.hash, ctx);
    const own = why.source === 'own' || (!!ctx.me && item.author === ctx.me);
    if (visibility.kind === 'hidden' && !own) continue;
    out.push({ item, why, visibility: own ? { kind: 'shown' } : visibility });
  }
  return orderFeed(out, recipe.order, ctx.now);
}

export function orderFeed<T extends FeedItem>(
  entries: FeedEntry<T>[],
  order: Order,
  now: number,
): FeedEntry<T>[] {
  const byNewest = (a: FeedEntry<T>, b: FeedEntry<T>) =>
    b.item.createdAt.localeCompare(a.item.createdAt);
  const sorted = [...entries];
  if (order === 'newest') return sorted.sort(byNewest);
  const end = (e: FeedEntry<T>) =>
    e.item.expiresAt === null ? Number.POSITIVE_INFINITY : Date.parse(e.item.expiresAt);
  void now;
  return sorted.sort((a, b) => end(a) - end(b) || byNewest(a, b));
}

/** The sentence "Proč to vidím". `name` turns an identity into a nickname. */
export function whySentence(
  entry: Pick<FeedEntry, 'why' | 'item'>,
  recipe: Recipe,
  name: (id: string) => string,
): string {
  const { why, item } = entry;
  const order =
    recipe.order === 'newest' ? 'Řadím od nejnovějšího.' : 'Řadím podle toho, co končí nejdřív.';
  let reason: string;
  switch (why.source) {
    case 'own':
      reason = 'Je to tvůj příspěvek.';
      break;
    case 'city':
      reason = `Máš zapnuté „Radnice a úřady“ a píše to ${why.institution ?? 'úřad'}.`;
      break;
    case 'cityOrgs':
      reason = `Máš zapnuté městské organizace a ${why.institution ?? 'instituce'} je jedna z nich.`;
      break;
    case 'clubs':
      reason = `Máš zapnuté spolky a ${why.institution ?? 'spolek'} je spolek.`;
      break;
    case 'businesses':
      reason = `Máš zapnuté podniky a ${why.institution ?? 'podnik'} je podnik.`;
      break;
    case 'friends':
      reason = `${name(item.author)} je tvůj kámoš a máš zapnuté kámoše.`;
      break;
    case 'friendsOfFriends':
      reason = `${name(item.author)} je kámoš tvého kámoše ${name(why.via ?? '')} a máš zapnuté kámoše kámošů.`;
      break;
    case 'imported':
      reason = `Je převzatý z ${item.body.origin?.name ?? 'jiné sítě'} a máš zapnuté převzaté příspěvky.`;
      break;
    case 'tourists':
      reason = `${name(item.author)} je turista a máš zapnuté turisty.`;
      break;
  }
  const friendsOnly = item.body.friendsOnly ? ' Autor ho napsal jen pro kámoše.' : '';
  return `${reason}${friendsOnly} ${order}`;
}

export const SOURCE_LABELS: Record<SourceId, { title: string; hint: string }> = {
  city: { title: 'Radnice a úřady', hint: 'Město, odbory' },
  cityOrgs: { title: 'Městské organizace', hint: 'Knihovna, muzeum, škola, kulturní centrum' },
  clubs: { title: 'Spolky a oddíly', hint: 'Kluby, kroužky, sdružení' },
  businesses: { title: 'Podniky', hint: 'Pekárna, kavárna, obchody' },
  friends: { title: 'Kámoši', hint: 'Lidé, které máš v kámoších' },
  friendsOfFriends: { title: 'Kámoši kámošů', hint: 'Kámoši tvých kámošů' },
  imported: { title: 'Převzaté z jiných sítí', hint: 'Příspěvky se značkou #brana' },
  tourists: { title: 'Turisti', hint: 'Návštěvníci, kteří tu nebydlí' },
};

/** The recipe with one source switched. Keeps the order of SOURCE_IDS. */
export function toggleSource(recipe: Recipe, source: SourceId, on: boolean): Recipe {
  const set = new Set(recipe.sources);
  if (on) set.add(source);
  else set.delete(source);
  return { ...recipe, sources: SOURCE_IDS.filter((id) => set.has(id)) };
}

/** Time left in words: "zmizí za 3 dny". */
export function expiryText(expiresAt: string | null, now: number): string {
  if (expiresAt === null) return 'Nemizí, patří do městského archivu.';
  const ms = Date.parse(expiresAt) - now;
  if (ms <= 0) return 'Už zmizel.';
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `Zmizí za ${minutes} min.`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `Zmizí za ${hours} h.`;
  const days = Math.round(hours / 24);
  if (days === 1) return 'Zmizí za 1 den.';
  if (days >= 2 && days <= 4) return `Zmizí za ${days} dny.`;
  return `Zmizí za ${days} dní.`;
}
