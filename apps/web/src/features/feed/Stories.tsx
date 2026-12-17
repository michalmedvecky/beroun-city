import { Button, cx } from '@beroun/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { recordsClient } from '../../records/client';
import type { FeedEntry } from './compose';
import type { StoryItem } from './data';
import styles from './feed.module.css';
import { LABEL_NAMES } from './labels';
import { isVideo } from './media';

const SEEN_KEY = 'beroun.deni.seenStories';
const SLIDE_MS = 5000;

function readSeen(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}

export interface StoryGroup {
  key: string;
  name: string;
  stories: FeedEntry<StoryItem>[];
}

/** Stories grouped by who tells them (institution or person), newest group first. */
export function groupStories(
  entries: FeedEntry<StoryItem>[],
  nameOf: (item: StoryItem) => string,
): StoryGroup[] {
  const groups = new Map<string, StoryGroup>();
  for (const entry of [...entries].sort((a, b) =>
    a.item.createdAt.localeCompare(b.item.createdAt),
  )) {
    const key = entry.item.actingFor ?? entry.item.author;
    const group = groups.get(key) ?? { key, name: nameOf(entry.item), stories: [] };
    group.stories.push(entry);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) =>
    (b.stories[b.stories.length - 1] as FeedEntry<StoryItem>).item.createdAt.localeCompare(
      (a.stories[a.stories.length - 1] as FeedEntry<StoryItem>).item.createdAt,
    ),
  );
}

/** File of the newest picture in a group, shown in its circle like a profile photo. */
function coverOf(group: StoryGroup): string | null {
  for (let i = group.stories.length - 1; i >= 0; i -= 1) {
    const media = group.stories[i]?.item.storyBody.media;
    if (media && media.mimeType.startsWith('image/')) return media.hash;
  }
  return null;
}

export function StoryBar({
  groups,
  me,
  onDelete,
}: {
  groups: StoryGroup[];
  me: string | null;
  onDelete: (story: StoryItem) => void;
}) {
  const [seen, setSeen] = useState(readSeen);
  const [open, setOpen] = useState<number | null>(null);

  const ordered = useMemo(() => {
    const unseen = (g: StoryGroup) => g.stories.some((s) => !seen.has(s.item.hash));
    return [...groups].sort((a, b) => Number(unseen(b)) - Number(unseen(a)));
  }, [groups, seen]);

  function markSeen(hash: string) {
    setSeen((current) => {
      if (current.has(hash)) return current;
      const next = new Set(current).add(hash);
      try {
        localStorage.setItem(SEEN_KEY, JSON.stringify([...next].slice(-300)));
      } catch {
        // Without storage the circles just stay colourful.
      }
      return next;
    });
  }

  if (ordered.length === 0) return null;
  return (
    <>
      <ul className={styles.storyBar} aria-label="Příběhy" data-testid="story-bar">
        {ordered.map((group, index) => {
          const unseen = group.stories.some((s) => !seen.has(s.item.hash));
          return (
            <li key={group.key}>
              <button
                type="button"
                className={cx(styles.storyCircle, !unseen && styles.storySeen)}
                onClick={() => setOpen(index)}
                data-testid="story-circle"
                aria-label={`Příběh: ${group.name}${unseen ? ', nový' : ''}`}
              >
                <span className={styles.storyRing}>
                  <span className={styles.storyFace} aria-hidden="true">
                    {(group.name.trim()[0] ?? '?').toUpperCase()}
                    {coverOf(group) ? (
                      <img
                        className={styles.storyFacePhoto}
                        src={recordsClient.fileUrl(coverOf(group) as string)}
                        alt=""
                        loading="lazy"
                      />
                    ) : null}
                  </span>
                </span>
                <span className={styles.storyName}>{group.name}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {open !== null ? (
        <StoryViewer
          groups={ordered}
          start={open}
          me={me}
          onSeen={markSeen}
          onDelete={onDelete}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </>
  );
}

function StoryViewer({
  groups,
  start,
  me,
  onSeen,
  onDelete,
  onClose,
}: {
  groups: StoryGroup[];
  start: number;
  me: string | null;
  onSeen: (hash: string) => void;
  onDelete: (story: StoryItem) => void;
  onClose: () => void;
}) {
  const [groupIndex, setGroupIndex] = useState(start);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [unfolded, setUnfolded] = useState<string | null>(null);
  const ref = useRef<HTMLDialogElement>(null);
  const group = groups[groupIndex];
  const entry = group?.stories[index];
  const warned =
    entry?.visibility.kind === 'warned' && unfolded !== entry.item.hash ? entry.visibility : null;
  const stopped = paused || !!warned;

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    }
  }, []);

  const hash = entry?.item.hash;
  useEffect(() => {
    if (hash) onSeen(hash);
    // onSeen is stable enough: it only reads state through the setter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hash]);

  function next() {
    if (!group) return;
    if (index + 1 < group.stories.length) setIndex(index + 1);
    else if (groupIndex + 1 < groups.length) {
      setGroupIndex(groupIndex + 1);
      setIndex(0);
    } else onClose();
  }
  function previous() {
    if (index > 0) setIndex(index - 1);
    else if (groupIndex > 0) {
      const before = groups[groupIndex - 1] as StoryGroup;
      setGroupIndex(groupIndex - 1);
      setIndex(before.stories.length - 1);
    }
  }

  const nextRef = useRef(next);
  useEffect(() => {
    nextRef.current = next;
  });
  useEffect(() => {
    if (stopped || !hash) return;
    const timer = window.setTimeout(() => nextRef.current(), SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [hash, stopped]);

  if (!group || !entry) return null;
  const story = entry.item;
  const body = story.storyBody;
  const own = !!me && story.author === me;

  return (
    <dialog
      ref={ref}
      className={styles.storyView}
      aria-label={`Příběh: ${group.name}`}
      data-testid="story-viewer"
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div
        className={cx(styles.storySlide, styles[`bg_${body.background ?? 'accent'}`])}
        data-testid="story-slide"
      >
        <ol className={styles.segments} aria-hidden="true">
          {group.stories.map((s, i) => (
            <li key={s.item.hash} className={styles.segment}>
              <i
                className={cx(
                  i < index && styles.segDone,
                  i === index && !stopped && styles.segRun,
                  i === index && stopped && styles.segStill,
                )}
              />
            </li>
          ))}
        </ol>
        <div className={styles.storyTop}>
          <strong>{group.name}</strong>
          <span className={styles.storyCount}>
            {index + 1} z {group.stories.length}
          </span>
          <button
            type="button"
            className={styles.storyBtn}
            onClick={() => setPaused((p) => !p)}
            aria-pressed={paused}
          >
            {paused ? 'Pustit dál' : 'Pozastavit'}
          </button>
          <button type="button" className={styles.storyBtn} onClick={onClose}>
            Zavřít
          </button>
        </div>

        {warned ? (
          <div className={styles.storyCenter}>
            <div className={styles.notice} role="group" aria-label="Upozornění moderátora">
              <p>
                <strong>Tenhle příběh má upozornění: {LABEL_NAMES[warned.label.value]}.</strong>
              </p>
              {warned.label.reason ? <p>Důvod: {warned.label.reason}</p> : null}
              <Button size="sm" variant="outline" onClick={() => setUnfolded(story.hash)}>
                Přesto zobrazit
              </Button>
            </div>
          </div>
        ) : (
          <>
            {body.media ? (
              isVideo(body.media.mimeType) ? (
                <video
                  className={styles.storyMedia}
                  src={recordsClient.fileUrl(body.media.hash)}
                  autoPlay
                  muted
                  playsInline
                  loop
                  aria-label={body.media.alt ?? 'Krátké video'}
                />
              ) : (
                <img
                  className={styles.storyMedia}
                  src={recordsClient.fileUrl(body.media.hash)}
                  alt={body.media.alt ?? ''}
                />
              )
            ) : null}
            {body.text ? (
              <p className={cx(styles.storyText, body.media && styles.storyCaption)}>{body.text}</p>
            ) : null}
          </>
        )}

        <div className={styles.storyNav}>
          <button
            type="button"
            className={styles.storyPrev}
            onClick={previous}
            aria-label="Předchozí příběh"
          />
          <button
            type="button"
            className={styles.storyNext}
            onClick={next}
            aria-label="Další příběh"
            data-testid="story-next"
          />
        </div>
        {own ? (
          <button
            type="button"
            className={cx(styles.storyBtn, styles.storyDelete)}
            onClick={() => {
              onDelete(story);
              next();
            }}
          >
            Smazat můj příběh
          </button>
        ) : null}
        <p className={styles.storyFoot}>Zmizí nejpozději za 24 hodin od vzniku.</p>
      </div>
    </dialog>
  );
}
