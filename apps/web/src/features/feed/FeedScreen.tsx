import { RecordTypes } from '@beroun/records';
import { BottomSheet, Button, Card, Tag, cx, useToast, useXRayReport } from '@beroun/ui';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { nameOf, useFriendship, useNicknames } from '../../identity/data';
import { useIdentity } from '../../identity/useIdentity';
import { useRecords } from '../../records/useRecords';
import { usePostActions, type ReactionValue } from './actions';
import { Composer, type WriteAs } from './Composer';
import { ConnectSheet } from './Connect';
import {
  composeFeed,
  decidingLabel,
  type FeedContext,
  type Recipe,
  type SourceId,
  type Tab,
} from './compose';
import {
  useFeedContext,
  useFeedData,
  useHideLabeled,
  useRecipe,
  type PostItem,
  type StoryItem,
} from './data';
import styles from './feed.module.css';
import { PostCard } from './PostCard';
import { SourcesSheet } from './Sources';
import { groupStories, StoryBar } from './Stories';

const TAB_LABELS: Record<Tab, string> = {
  all: 'Vše',
  city: 'Radnice',
  events: 'Akce',
  friends: 'Kámoši',
  tourists: 'Turisti',
};
const TABS = Object.keys(TAB_LABELS) as Tab[];
const PAGE = 20;

/** The source whose switch hides a tab completely. */
const TAB_SOURCES: Partial<Record<Tab, SourceId[]>> = {
  city: ['city', 'cityOrgs'],
  friends: ['friends', 'friendsOfFriends'],
  tourists: ['tourists'],
};

export default function FeedScreen() {
  const toast = useToast();
  const report = useXRayReport();
  const identity = useIdentity();
  const { create, instance } = useRecords();
  const actions = usePostActions();
  const me = identity.identity;
  const credential = identity.credentials[instance];
  const isChild = !!credential?.guardian;
  const canWrite = identity.tier !== 'anonymous' && identity.status === 'ready';

  const data = useFeedData(instance);
  const base = useFeedContext(instance, me, data.posts.length);
  const hideLabeled = useHideLabeled(me, isChild);
  const recipeState = useRecipe(me, instance, isChild, (recipe: Recipe) =>
    create('recipe', { sources: recipe.sources, order: recipe.order }),
  );
  const { recipe } = recipeState;

  const [tab, setTab] = useState<Tab>('all');
  const [page, setPage] = useState<{ key: string; n: number }>({ key: '', n: PAGE });
  const [now, setNow] = useState(() => Date.now());
  const [composing, setComposing] = useState(false);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  const [sharing, setSharing] = useState<PostItem | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const pageKey = `${tab}|${instance}|${recipe.sources.join()}|${recipe.order}`;
  const shown = page.key === pageKey ? page.n : PAGE;

  const ctx = useMemo<FeedContext>(
    () => ({
      me,
      friends: base.friends,
      friendsOfFriends: base.friendsOfFriends,
      institutions: base.institutions,
      tiers: base.tiers,
      labels: data.labels,
      isChild,
      hideLabeled,
      now,
    }),
    [me, base, data.labels, isChild, hideLabeled, now],
  );

  const entries = useMemo(
    () => composeFeed(data.posts, recipe, ctx, tab),
    [data.posts, recipe, ctx, tab],
  );
  const storyEntries = useMemo(
    () => composeFeed<StoryItem>(data.stories, recipe, ctx, 'all'),
    [data.stories, recipe, ctx],
  );

  const ids = useMemo(() => {
    const set = new Set<string>();
    for (const e of entries) {
      set.add(e.item.author);
      if (e.why.via) set.add(e.why.via);
    }
    for (const e of storyEntries) set.add(e.item.author);
    for (const f of base.friends) set.add(f);
    return [...set];
  }, [entries, storyEntries, base.friends]);
  const names = useNicknames(ids);
  const name = useCallback((id: string) => nameOf(names, id), [names]);
  const authorName = useCallback(
    (item: { author: string; actingFor?: string | undefined }) =>
      item.actingFor
        ? (base.institutions.get(item.actingFor)?.name ?? 'Instituce')
        : name(item.author),
    [base.institutions, name],
  );

  const groups = useMemo(
    () => groupStories(storyEntries, (item) => authorName(item)),
    [storyEntries, authorName],
  );

  const writeAs: WriteAs[] = useMemo(
    () =>
      (identity.info?.memberships ?? [])
        .filter((m) => m.role === 'admin' || m.role === 'member')
        .map((m) => ({
          id: m.institution,
          name: base.institutions.get(m.institution)?.name ?? 'Instituce',
        })),
    [identity.info, base.institutions],
  );

  const friendList = useFriendship(me);

  const fail = (error: unknown) =>
    toast.show(error instanceof Error ? error.message : 'Něco se nepovedlo.');

  async function onReact(hash: string, value: ReactionValue, mine: string | undefined) {
    setBusy(true);
    try {
      if (mine) await actions.retract(mine);
      else await actions.react(hash, value);
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(post: { hash: string }) {
    setBusy(true);
    try {
      await actions.retract(post.hash);
      toast.show('Smazáno. Zmizelo i ostatním.');
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  }

  async function onAppeal(labelHash: string, text: string) {
    setBusy(true);
    try {
      await actions.appeal(labelHash, text);
      toast.show('Odvolání je odeslané.');
    } catch (error) {
      fail(error);
      throw error;
    } finally {
      setBusy(false);
    }
  }

  async function sendShare() {
    if (!sharing || !me || picked.length === 0) return;
    setBusy(true);
    try {
      const text = `${name(sharing.author)}: ${sharing.body.text ?? ''}`.slice(0, 600);
      await actions.share(picked, me, `Koukni na tohle z Dění: ${text}`);
      toast.show('Poslané. Dostanou to jako soukromou zprávu.');
      setSharing(null);
      setPicked([]);
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  }

  const visible = entries.slice(0, shown);
  const takedowns = data.takedowns.filter(
    (t) => now - Date.parse(t.createdAt) < 14 * 86_400_000 && (tab === 'all' || tab === 'city'),
  );
  const sourceOff = TAB_SOURCES[tab]?.every((s) => !recipe.sources.includes(s)) ?? false;

  return (
    <div className={styles.screen} data-testid="feed-screen">
      <div className={styles.titleRow}>
        <h1 className={styles.title}>Dění</h1>
        <div className={styles.titleActions}>
          <Button
            size="sm"
            variant="accent"
            onClick={() => setComposing(true)}
            disabled={!canWrite}
            data-testid="new-post"
          >
            Napsat
          </Button>
        </div>
      </div>

      {!canWrite && identity.status === 'ready' ? (
        <p className={styles.lockNote} data-testid="anon-note">
          Jsi anonymní, takže můžeš číst, ale ne psát ani reagovat. Psaní začíná u návštěvníka,
          kterého si můžeš ověřit. <Link to="/app/identita">Ověřit se</Link>.
        </p>
      ) : null}

      <StoryBar groups={groups} me={me} onDelete={(story) => void onDelete(story)} />

      <div className={styles.controls}>
        <div className={styles.tabs} role="tablist" aria-label="Záložky Dění">
          {TABS.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={cx(styles.tab, tab === id && styles.tabOn)}
              onClick={() => setTab(id)}
              data-testid={`tab-${id}`}
            >
              {TAB_LABELS[id]}
            </button>
          ))}
        </div>
        <div className={styles.sourceRow}>
          <button
            type="button"
            className={styles.sourcesButton}
            onClick={() => setSourcesOpen(true)}
            data-testid="open-sources"
          >
            Od koho chci příspěvky
            <span className={styles.small}>
              {' '}
              · {recipe.sources.length} z 8 ·{' '}
              {recipe.order === 'newest' ? 'nejnovější' : 'co končí nejdřív'}
            </span>
            {recipeState.locked ? <Tag tone="warn"> zamčeno rodičem</Tag> : null}
          </button>
          <button
            type="button"
            className={styles.linkButton}
            onClick={() => setConnectOpen(true)}
            data-testid="open-connect"
          >
            Propojit účet
          </button>
        </div>
      </div>

      {data.error ? <p className={styles.lockNote}>{data.error}</p> : null}

      {takedowns.map((t) => (
        <Card key={t.hash}>
          <p data-testid="takedown-note">
            <strong>Příspěvek byl stažen.</strong> Veřejný důvod: {t.reason}
          </p>
          <p className={styles.small}>
            Obsah je smazaný, zůstal jen tenhle záznam o tom, proč. Stáhnout smí jen město.
          </p>
        </Card>
      ))}

      <ul className={styles.list} aria-label="Příspěvky" data-testid="feed-list">
        {visible.map((entry) => {
          const post = entry.item;
          const labels = data.labels.get(post.hash) ?? [];
          const own = decidingLabel(labels);
          return (
            <li key={post.hash}>
              <PostCard
                entry={entry}
                recipe={recipe}
                now={now}
                name={name}
                authorName={authorName(post)}
                labels={labels}
                appealed={own ? data.appeals.get(own.hash) : undefined}
                reactions={data.reactions.get(post.hash)}
                me={me}
                canWrite={canWrite}
                busy={busy}
                onReact={(hash, value, mine) => void onReact(hash, value, mine)}
                onShare={(p) => {
                  setSharing(p);
                  setPicked([]);
                }}
                onDelete={(p) => void onDelete(p)}
                onAppeal={(label, text) => onAppeal(label.hash, text)}
                onOpenWhy={(p, sentence) =>
                  report({
                    action: 'read',
                    type: RecordTypes.post.type,
                    record: { otisk: p.hash, proc: sentence, text: p.body.text },
                    signedBy: `identita ${p.author}`,
                    at: new Date().toISOString(),
                  })
                }
              />
            </li>
          );
        })}
      </ul>

      {data.loaded && entries.length === 0 ? (
        <Card>
          <p data-testid="feed-empty">
            {sourceOff
              ? 'Tenhle zdroj máš vypnutý, proto tu nic není. Zapni ho v „Od koho chci příspěvky“.'
              : tab === 'all'
                ? 'S tímhle nastavením tu zatím nic není. Zkus zapnout další zdroje nebo napiš první příspěvek.'
                : 'V téhle záložce teď nic není.'}
          </p>
        </Card>
      ) : null}

      {entries.length > shown ? (
        <Button block variant="outline" onClick={() => setPage({ key: pageKey, n: shown + PAGE })}>
          Ukázat dalších {Math.min(PAGE, entries.length - shown)}
        </Button>
      ) : null}

      {data.loaded && entries.length > 0 && entries.length <= shown ? (
        <p className={styles.end} data-testid="feed-end">
          To je všechno. Víc teď není, tak se jdi proběhnout ven. Zítra tu bude něco nového.
        </p>
      ) : null}

      <Composer
        open={composing}
        onClose={() => setComposing(false)}
        writeAs={writeAs}
        onCreated={() => setTab('all')}
      />
      <SourcesSheet
        open={sourcesOpen}
        onClose={() => setSourcesOpen(false)}
        recipe={recipe}
        locked={recipeState.locked}
        isChild={isChild}
        onChange={recipeState.setRecipe}
      />
      <ConnectSheet
        open={connectOpen}
        onClose={() => setConnectOpen(false)}
        canWrite={canWrite}
        onCreated={() => setTab('all')}
      />

      <BottomShare
        post={sharing}
        friends={friendList.friends}
        name={name}
        picked={picked}
        setPicked={setPicked}
        busy={busy}
        onClose={() => setSharing(null)}
        onSend={() => void sendShare()}
      />
    </div>
  );
}

function BottomShare({
  post,
  friends,
  name,
  picked,
  setPicked,
  busy,
  onClose,
  onSend,
}: {
  post: PostItem | null;
  friends: string[];
  name: (id: string) => string;
  picked: string[];
  setPicked: (ids: string[]) => void;
  busy: boolean;
  onClose: () => void;
  onSend: () => void;
}) {
  return (
    <BottomSheet open={post !== null} onClose={onClose} title="Poslat kámošům" testId="share">
      {friends.length === 0 ? (
        <p>Zatím nemáš žádné kámoše. Přidáš je v „Já a ověření“.</p>
      ) : (
        <ul className={styles.sourceList}>
          {friends.map((id) => (
            <li key={id}>
              <label className={styles.choice}>
                <input
                  type="checkbox"
                  checked={picked.includes(id)}
                  onChange={(event) =>
                    setPicked(
                      event.target.checked ? [...picked, id] : picked.filter((p) => p !== id),
                    )
                  }
                />
                {name(id)}
              </label>
            </li>
          ))}
        </ul>
      )}
      <p className={styles.small}>
        Pošle se jako soukromá zpráva. V demu není šifrovaná, server ji vidí.
      </p>
      <Button
        variant="accent"
        block
        disabled={busy || picked.length === 0}
        onClick={onSend}
        data-testid="share-send"
      >
        Poslat
      </Button>
    </BottomSheet>
  );
}
