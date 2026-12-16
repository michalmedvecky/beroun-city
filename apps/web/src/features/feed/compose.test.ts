import { describe, expect, it } from 'vitest';
import {
  DEFAULT_RECIPE,
  composeFeed,
  decidingLabel,
  expiryText,
  toggleSource,
  whySentence,
  type FeedContext,
  type FeedItem,
  type LabelInfo,
  type Recipe,
} from './compose';

const NOW = Date.parse('2026-12-16T12:00:00Z');
const ME = 'did:demo:me';

function item(hash: string, over: Partial<FeedItem> & { body?: FeedItem['body'] } = {}): FeedItem {
  return {
    hash,
    author: 'did:demo:stranger',
    createdAt: '2026-12-16T10:00:00Z',
    expiresAt: '2027-01-16T10:00:00Z',
    body: { text: hash },
    ...over,
  };
}

function ctx(over: Partial<FeedContext> = {}): FeedContext {
  return {
    me: ME,
    friends: new Set(['did:demo:friend']),
    friendsOfFriends: new Map([['did:demo:fof', 'did:demo:friend']]),
    institutions: new Map([
      ['org:town', { id: 'org:town', name: 'Městský úřad', kind: 'office', parent: null }],
      ['org:lib', { id: 'org:lib', name: 'Knihovna', kind: 'library', parent: 'org:town' }],
      ['org:club', { id: 'org:club', name: 'Oddíl', kind: 'club', parent: null }],
      ['org:shop', { id: 'org:shop', name: 'Pekárna', kind: 'business', parent: null }],
    ]),
    tiers: new Map([
      ['did:demo:tourist', 'visitor'],
      ['did:demo:stranger', 'resident'],
    ]),
    labels: new Map(),
    isChild: false,
    hideLabeled: true,
    now: NOW,
    ...over,
  };
}

const POSTS: FeedItem[] = [
  item('town', { actingFor: 'org:town', createdAt: '2026-12-16T09:00:00Z' }),
  item('lib', { actingFor: 'org:lib', createdAt: '2026-12-16T08:00:00Z' }),
  item('club', { actingFor: 'org:club', createdAt: '2026-12-16T07:00:00Z' }),
  item('shop', { actingFor: 'org:shop', createdAt: '2026-12-16T06:00:00Z' }),
  item('friend', { author: 'did:demo:friend', createdAt: '2026-12-16T05:00:00Z' }),
  item('fof', { author: 'did:demo:fof', createdAt: '2026-12-16T04:00:00Z' }),
  item('tourist', { author: 'did:demo:tourist', createdAt: '2026-12-16T03:00:00Z' }),
  item('imported', {
    author: 'did:demo:stranger',
    createdAt: '2026-12-16T02:30:00Z',
    body: { text: 'x', tags: ['brana'], origin: { name: 'Instagram', url: 'https://example.org' } },
  }),
  item('stranger'),
  item('mine', { author: ME, createdAt: '2026-12-16T01:00:00Z' }),
];

const hashes = (recipe: Recipe, c = ctx(), tab: Parameters<typeof composeFeed>[3] = 'all') =>
  composeFeed(POSTS, recipe, c, tab).map((e) => e.item.hash);

describe('composeFeed', () => {
  it('shows every enabled source and never a stranger', () => {
    expect(hashes(DEFAULT_RECIPE)).toEqual([
      'town',
      'lib',
      'club',
      'shop',
      'friend',
      'fof',
      'tourist',
      'imported',
      'mine',
    ]);
  });

  it('a switched-off source disappears at once, own posts stay', () => {
    const recipe = toggleSource(DEFAULT_RECIPE, 'friends', false);
    expect(hashes(recipe)).not.toContain('friend');
    expect(hashes(recipe)).toContain('mine');
    const none: Recipe = { sources: [], order: 'newest' };
    expect(hashes(none)).toEqual(['mine']);
  });

  it('maps institutions by kind', () => {
    const only = (source: Recipe['sources'][number]) =>
      hashes({ sources: [source], order: 'newest' }).filter((h) => h !== 'mine');
    expect(only('city')).toEqual(['town']);
    expect(only('cityOrgs')).toEqual(['lib']);
    expect(only('clubs')).toEqual(['club']);
    expect(only('businesses')).toEqual(['shop']);
    expect(only('friendsOfFriends')).toEqual(['fof']);
    expect(only('tourists')).toEqual(['tourist']);
    expect(only('imported')).toEqual(['imported']);
  });

  it('tabs filter on top of the recipe', () => {
    expect(hashes(DEFAULT_RECIPE, ctx(), 'city')).toEqual(['town', 'lib']);
    expect(hashes(DEFAULT_RECIPE, ctx(), 'friends')).toEqual(['friend', 'fof']);
    expect(hashes(DEFAULT_RECIPE, ctx(), 'tourists')).toEqual(['tourist']);
    expect(hashes(toggleSource(DEFAULT_RECIPE, 'city', false), ctx(), 'city')).toEqual(['lib']);
  });

  it('events tab uses the event tag or context', () => {
    const list = [
      item('a', { actingFor: 'org:club', body: { text: 'a', tags: ['akce'] } }),
      item('b', { actingFor: 'org:club', body: { text: 'b', context: 'Akce: trh' } }),
      item('c', { actingFor: 'org:club' }),
    ];
    const got = composeFeed(list, DEFAULT_RECIPE, ctx(), 'events').map((e) => e.item.hash);
    expect(got.sort()).toEqual(['a', 'b']);
  });

  it('orders newest first or the one that ends first', () => {
    const list = [
      item('late', { actingFor: 'org:town', expiresAt: '2027-02-01T00:00:00Z' }),
      item('soon', {
        actingFor: 'org:town',
        createdAt: '2026-12-16T01:00:00Z',
        expiresAt: '2026-12-17T00:00:00Z',
      }),
      item('forever', {
        actingFor: 'org:town',
        createdAt: '2026-12-16T11:00:00Z',
        expiresAt: null,
      }),
    ];
    const names = (order: Recipe['order']) =>
      composeFeed(list, { sources: ['city'], order }, ctx()).map((e) => e.item.hash);
    expect(names('newest')).toEqual(['forever', 'late', 'soon']);
    expect(names('endingSoon')).toEqual(['soon', 'late', 'forever']);
  });

  it('drops expired items and friends-only posts of non-friends', () => {
    const list = [
      item('old', { actingFor: 'org:town', expiresAt: '2026-12-16T11:59:00Z' }),
      item('secret', { author: 'did:demo:fof', body: { text: 's', friendsOnly: true } }),
      item('secret-friend', { author: 'did:demo:friend', body: { text: 's', friendsOnly: true } }),
    ];
    expect(composeFeed(list, DEFAULT_RECIPE, ctx()).map((e) => e.item.hash)).toEqual([
      'secret-friend',
    ]);
  });

  it('is a pure function: same input, same output', () => {
    expect(hashes(DEFAULT_RECIPE)).toEqual(hashes(DEFAULT_RECIPE));
  });
});

describe('moderation labels', () => {
  const insult: LabelInfo = {
    hash: 'L1',
    value: 'insult',
    reason: 'Urážka.',
    createdAt: '2026-12-16T10:05:00Z',
  };
  const labels = new Map([['town', [insult]]]);

  it('hides behind a notice for adults, with the reason', () => {
    const entry = composeFeed(POSTS, DEFAULT_RECIPE, ctx({ labels })).find(
      (e) => e.item.hash === 'town',
    );
    expect(entry?.visibility).toEqual({ kind: 'warned', label: insult });
  });

  it('hides completely from a child, or warns when the parent allows it', () => {
    const child = ctx({ labels, isChild: true });
    expect(composeFeed(POSTS, DEFAULT_RECIPE, child).map((e) => e.item.hash)).not.toContain('town');
    const soft = ctx({ labels, isChild: true, hideLabeled: false });
    expect(
      composeFeed(POSTS, DEFAULT_RECIPE, soft).find((e) => e.item.hash === 'town'),
    ).toBeTruthy();
  });

  it('a later label can cancel an earlier one; ok does not hide', () => {
    const cancel: LabelInfo = {
      hash: 'L2',
      value: 'ok',
      negates: 'L1',
      createdAt: '2026-12-16T11:00:00Z',
    };
    expect(decidingLabel([insult, cancel])).toBeNull();
    expect(decidingLabel([{ ...insult, value: 'ok' }])).toBeNull();
  });

  it('the author still sees an own labelled post', () => {
    const mineLabels = new Map([['mine', [insult]]]);
    const entry = composeFeed(
      POSTS,
      DEFAULT_RECIPE,
      ctx({ labels: mineLabels, isChild: true }),
    ).find((e) => e.item.hash === 'mine');
    expect(entry?.visibility.kind).toBe('shown');
  });
});

describe('texts', () => {
  const name = (id: string) => (id === 'did:demo:friend' ? 'Liška' : 'Někdo');

  it('explains why in words', () => {
    const entries = composeFeed(POSTS, DEFAULT_RECIPE, ctx());
    const sentence = (hash: string) =>
      whySentence(
        entries.find((e) => e.item.hash === hash)!,
        DEFAULT_RECIPE,
        name,
      );
    expect(sentence('friend')).toContain('Liška je tvůj kámoš');
    expect(sentence('fof')).toContain('kámoš tvého kámoše Liška');
    expect(sentence('lib')).toContain('Knihovna');
    expect(sentence('imported')).toContain('Instagram');
    expect(sentence('mine')).toContain('tvůj příspěvek');
    expect(sentence('town')).toContain('od nejnovějšího');
  });

  it('says when something disappears', () => {
    expect(expiryText(null, NOW)).toContain('archivu');
    expect(expiryText(new Date(NOW + 5 * 60_000).toISOString(), NOW)).toBe('Zmizí za 5 min.');
    expect(expiryText(new Date(NOW + 3 * 86_400_000).toISOString(), NOW)).toBe('Zmizí za 3 dny.');
  });
});
