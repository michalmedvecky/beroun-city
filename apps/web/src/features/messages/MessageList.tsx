import { Button, Card, Field, Tag } from '@beroun/ui';
import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import { useFriendship } from '../../identity/data';
import { useIdentity } from '../../identity/useIdentity';
import { summarize, useEnvelopes, useMessagesConfig, usePeople } from './data';
import { lifetimeWords, previewOf } from './payload';
import { ANONYMOUS_BLOCK } from './Thread';
import { useMessaging } from './useMessaging';
import styles from './messages.module.css';

/** `/app/zpravy`: my conversations. */
export function MessageList() {
  const identity = useIdentity();
  const config = useMessagesConfig();
  const { messages, loaded } = useEnvelopes();
  const list = useMemo(() => summarize(messages, identity.identity), [messages, identity.identity]);
  const everyone = useMemo(() => [...new Set(list.flatMap((c) => c.participants))], [list]);
  const name = usePeople(everyone);

  return (
    <div className={styles.stack}>
      <h1 className={styles.title}>Zprávy</h1>
      <p className={styles.lead}>
        Soukromé zprávy mezi lidmi z dema. Zmizí po {lifetimeWords(config.expirySeconds)}.
      </p>
      <div className={styles.row}>
        <Tag tone="warn">nešifrováno (demo)</Tag>
        <Link to="/app/zpravy/nova">
          <Button variant="accent" data-testid="new-message">
            Nová zpráva
          </Button>
        </Link>
      </div>
      {identity.tier === 'anonymous' ? (
        <p className={styles.notice} role="status">
          {ANONYMOUS_BLOCK}
        </p>
      ) : null}
      {loaded && list.length === 0 ? (
        <p className={styles.meta} data-testid="no-conversations">
          Zatím nikomu nepíšeš. Začni novou zprávou, nebo napiš kámošovi z jeho profilu.
        </p>
      ) : null}
      <ul className={styles.list} data-testid="conversations">
        {list.map((c) => (
          <li key={c.id}>
            <Link to={`/app/zpravy/${encodeURIComponent(c.id)}`} className={styles.link}>
              <span className={styles.linkTitle}>
                {c.groupTitle ?? (c.participants.map(name).join(', ') || 'Konverzace')}
                {c.kind === 'group' ? ' (skupina)' : ''}
              </span>
              {c.about ? <span className={styles.meta}>K věci: {c.about.title}</span> : null}
              <span className={styles.preview}>{previewOf(c.last.payload)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** `/app/zpravy/nova`: choose friends and start a conversation or a group. */
export function NewMessage() {
  const identity = useIdentity();
  const navigate = useNavigate();
  const { open } = useMessaging();
  const friends = useFriendship(identity.identity);
  const name = usePeople(friends.friends);
  const [chosen, setChosen] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);

  function toggle(id: string) {
    setChosen((current) =>
      current.includes(id) ? current.filter((x) => x !== id) : [...current, id],
    );
  }

  async function start() {
    try {
      const chat = await open({
        with: chosen,
        ...(chosen.length > 1 && title.trim() ? { groupTitle: title.trim() } : {}),
      });
      navigate(chat.path);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Konverzaci se nepovedlo otevřít.');
    }
  }

  return (
    <div className={styles.stack}>
      <Link to="/app/zpravy" className={styles.back}>
        ← Zprávy
      </Link>
      <h1 className={styles.title}>Nová zpráva</h1>
      <Card title="Komu">
        {friends.loaded && friends.friends.length === 0 ? (
          <p className={styles.meta} data-testid="no-friends">
            Zatím nemáš žádné kámoše. Přidej je v části Já a ověření, Kámoši. Napsat můžeš i z
            nabídky nebo od spolku.
          </p>
        ) : null}
        <ul className={styles.list}>
          {friends.friends.map((id) => (
            <li key={id}>
              <label className={styles.check}>
                <input
                  type="checkbox"
                  checked={chosen.includes(id)}
                  onChange={() => toggle(id)}
                  data-testid="friend-check"
                />
                <span>{name(id)}</span>
              </label>
            </li>
          ))}
        </ul>
        {chosen.length > 1 ? (
          <Field
            label="Název skupiny"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={80}
          />
        ) : null}
        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}
        <Button
          variant="accent"
          block
          disabled={chosen.length === 0}
          onClick={() => void start()}
          data-testid="start-conversation"
        >
          {chosen.length > 1 ? 'Založit skupinu' : 'Otevřít konverzaci'}
        </Button>
      </Card>
    </div>
  );
}

/**
 * `/app/zpravy/k/<identity>`: opens the conversation with a person and goes to it.
 * The link to use from a friend's profile, an offer or a club. Optional `?a=` is the JSON of
 * `about` (kind, ref, title, href): the conversation then hangs on that thing.
 */
export function OpenWith() {
  const { identity: other = '' } = useParams();
  const [search] = useSearchParams();
  const { open } = useMessaging();
  const me = useIdentity();
  const [target, setTarget] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const rawAbout = search.get('a');

  useEffect(() => {
    if (!me.identity) return;
    let active = true;
    let about;
    try {
      about = rawAbout ? JSON.parse(rawAbout) : undefined;
    } catch {
      about = undefined;
    }
    open({ with: [other], about })
      .then((chat) => active && setTarget(chat.path))
      .catch((e: unknown) => active && setError(e instanceof Error ? e.message : String(e)));
    return () => {
      active = false;
    };
  }, [me.identity, other, rawAbout, open]);

  if (target) return <Navigate to={target} replace />;
  return error ? (
    <p className={styles.error} role="alert">
      {error}
    </p>
  ) : (
    <p className={styles.meta}>Otevírám konverzaci…</p>
  );
}
