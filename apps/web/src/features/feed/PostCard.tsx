import { recordsClient } from '../../records/client';
import { Button, Tag, cx } from '@beroun/ui';
import { useState } from 'react';
import { REACTIONS, type ReactionValue } from './actions';
import {
  decidingLabel,
  expiryText,
  whySentence,
  type FeedEntry,
  type LabelInfo,
  type Recipe,
} from './compose';
import type { PostItem, ReactionSummary } from './data';
import styles from './feed.module.css';
import { LABEL_NAMES, timeAgo } from './labels';
import { isVideo } from './media';

export interface PostCardProps {
  entry: FeedEntry<PostItem>;
  recipe: Recipe;
  now: number;
  name: (id: string) => string;
  authorName: string;
  labels: readonly LabelInfo[];
  appealed: string | undefined;
  reactions: ReactionSummary | undefined;
  me: string | null;
  canWrite: boolean;
  busy: boolean;
  onReact: (hash: string, value: ReactionValue, mine: string | undefined) => void;
  onShare: (post: PostItem) => void;
  onDelete: (post: PostItem) => void;
  onAppeal: (label: LabelInfo, text: string) => Promise<void>;
  onOpenWhy: (post: PostItem, sentence: string) => void;
}

function initial(name: string): string {
  return (name.trim()[0] ?? '?').toUpperCase();
}

export function PostCard(props: PostCardProps) {
  const { entry, recipe, now, name, authorName, labels, me, canWrite, busy } = props;
  const post = entry.item;
  const [whyOpen, setWhyOpen] = useState(false);
  const [unfolded, setUnfolded] = useState(false);
  const [appealOpen, setAppealOpen] = useState(false);
  const [appealText, setAppealText] = useState('');
  const own = entry.why.source === 'own' || post.author === me;
  const ownLabel = own ? decidingLabel(labels) : null;
  const warned = entry.visibility.kind === 'warned' && !unfolded;
  const label = entry.visibility.kind === 'warned' ? entry.visibility.label : null;
  const media = post.media ?? [];
  const hasMedia = media.length > 0;
  const sentence = whySentence(entry, recipe, name);
  const sourceClass = styles[`source_${entry.why.source}`];

  return (
    <article
      className={cx(styles.post, hasMedia ? styles.withMedia : styles.textOnly, sourceClass)}
      data-testid="post"
      data-hash={post.hash}
      data-source={entry.why.source}
    >
      <header className={styles.postHead}>
        <span className={styles.avatar} aria-hidden="true">
          {initial(authorName)}
        </span>
        <div className={styles.who}>
          <strong>{authorName}</strong>
          <span className={styles.meta}>
            {timeAgo(post.createdAt, now)}
            {post.body.context ? ` · ${post.body.context}` : ''}
          </span>
        </div>
        {post.body.friendsOnly ? <Tag tone="neutral">jen pro kámoše</Tag> : null}
        {post.body.origin ? <Tag tone="accent">převzato</Tag> : null}
      </header>

      {warned && label ? (
        <div className={styles.notice} role="group" aria-label="Upozornění moderátora">
          <p>
            <strong>Tenhle příspěvek má upozornění: {LABEL_NAMES[label.value]}.</strong>
          </p>
          {label.reason ? <p>Důvod: {label.reason}</p> : null}
          <p className={styles.small}>
            Příspěvek není smazaný, je jen schovaný. Označil ho moderátor, ne autor.
          </p>
          <Button size="sm" variant="outline" onClick={() => setUnfolded(true)}>
            Přesto zobrazit
          </Button>
        </div>
      ) : (
        <>
          {post.body.text ? <p className={styles.text}>{post.body.text}</p> : null}
          {hasMedia ? (
            <div className={styles.mediaBox}>
              {media.map((m) =>
                isVideo(m.mimeType) ? (
                  <video
                    key={m.hash}
                    className={styles.media}
                    src={recordsClient.fileUrl(m.hash)}
                    controls
                    playsInline
                    preload="metadata"
                    aria-label={m.alt ?? 'Krátké video'}
                  />
                ) : (
                  <figure key={m.hash} className={styles.figure}>
                    <img
                      className={styles.media}
                      src={recordsClient.fileUrl(m.hash)}
                      alt={m.alt ?? ''}
                      loading="lazy"
                    />
                    {/* A photograph taken from elsewhere shows its author and licence. */}
                    {m.alt?.startsWith('Foto: ') ? (
                      <figcaption className={styles.credit}>{m.alt}</figcaption>
                    ) : null}
                  </figure>
                ),
              )}
            </div>
          ) : null}
          {post.body.tags?.length ? (
            <p className={styles.tags}>{post.body.tags.map((t) => `#${t}`).join(' ')}</p>
          ) : null}
          {post.body.origin ? (
            <p className={styles.small}>
              Původ:{' '}
              <a href={post.body.origin.url} target="_blank" rel="noreferrer noopener">
                {post.body.origin.name}
              </a>
              . Převzatý příspěvek, ne napsaný tady.
            </p>
          ) : null}
        </>
      )}

      {ownLabel ? (
        <div className={styles.ownLabel} role="group" aria-label="Štítek tvého příspěvku">
          <p>
            <strong>Tvůj příspěvek má štítek: {LABEL_NAMES[ownLabel.value]}.</strong>
            {ownLabel.reason ? ` Důvod: ${ownLabel.reason}` : ''} Ostatním se ukazuje schovaný za
            upozornění.
          </p>
          {props.appealed ? (
            <p className={styles.small}>Odvolání je odeslané. Posoudí ho člověk.</p>
          ) : appealOpen ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void props.onAppeal(ownLabel, appealText).then(() => setAppealOpen(false));
              }}
            >
              <label className={styles.label}>
                Proč je štítek podle tebe omyl?
                <textarea
                  className={styles.textarea}
                  value={appealText}
                  onChange={(event) => setAppealText(event.target.value)}
                  rows={3}
                  maxLength={1000}
                  required
                />
              </label>
              <Button
                size="sm"
                variant="accent"
                type="submit"
                disabled={busy || !appealText.trim()}
              >
                Odeslat odvolání
              </Button>
            </form>
          ) : (
            <Button size="sm" variant="outline" onClick={() => setAppealOpen(true)}>
              Odvolat se
            </Button>
          )}
        </div>
      ) : null}

      <footer className={styles.postFoot}>
        <div className={styles.actions}>
          {REACTIONS.map((r) => {
            const count = props.reactions?.counts[r.value] ?? 0;
            const mine = props.reactions?.mine[r.value];
            return (
              <button
                key={r.value}
                type="button"
                className={cx(styles.react, mine && styles.reactOn)}
                aria-pressed={!!mine}
                aria-label={`${r.label}${count ? `, ${count}` : ''}`}
                disabled={!canWrite || busy}
                onClick={() => props.onReact(post.hash, r.value, mine)}
                data-testid={`react-${r.value}`}
              >
                <span aria-hidden="true">{r.icon}</span> {count > 0 ? count : ''}
              </button>
            );
          })}
          <button
            type="button"
            className={styles.react}
            disabled={!canWrite}
            onClick={() => props.onShare(post)}
          >
            Poslat kámošům
          </button>
        </div>
        <p className={styles.expiry} data-testid="expiry">
          {expiryText(post.expiresAt, now)}
        </p>
        <div className={styles.links}>
          <button
            type="button"
            className={styles.linkButton}
            aria-expanded={whyOpen}
            onClick={() => {
              setWhyOpen((v) => !v);
              if (!whyOpen) props.onOpenWhy(post, sentence);
            }}
          >
            Proč to vidím
          </button>
          {own ? (
            <button
              type="button"
              className={styles.linkButton}
              disabled={busy}
              onClick={() => props.onDelete(post)}
            >
              Smazat
            </button>
          ) : null}
        </div>
        {whyOpen ? (
          <p className={styles.why} data-testid="why">
            {sentence}
          </p>
        ) : null}
      </footer>
    </article>
  );
}
