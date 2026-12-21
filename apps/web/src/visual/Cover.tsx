import { Glyph, cx } from '@beroun/ui';
import type { Media } from '@beroun/records';
import { useState, type ReactNode } from 'react';
import { recordsClient } from '../records/client';
import styles from './Cover.module.css';
import { usePlacePhoto } from './placePhoto';
import { useVisual } from './useVisual';

/** Number of picture fills in tokens.css (--fill-picture-N). */
const FILLS = 6;

/** A stable fill for a key, so a card keeps its colour between visits. */
export function fillFor(key: string): number {
  let sum = 0;
  for (let i = 0; i < key.length; i += 1) sum = (sum * 31 + key.charCodeAt(i)) >>> 0;
  return (sum % FILLS) + 1;
}

export interface CoverProps {
  /** Pictures attached to the record; the first image wins. */
  media?: readonly Media[] | undefined;
  /** Text naming a place (event venue): a guide photo of that place if there is one. */
  place?: string | undefined;
  /** Shown big on the coloured fill when there is no photo. */
  emoji: string;
  /** Picks the colour of the fill. */
  fillKey: string;
  /** Short words on the picture, bottom left. */
  caption?: string | undefined;
  className?: string | undefined;
}

/**
 * The picture at the top of a card in the picture theme: the record's own photo,
 * a photo of the place it names, or a coloured fill with a big emoji. Photos from
 * elsewhere carry their author and licence. Renders nothing in the classic theme.
 */
export function Cover({ media, place, emoji, fillKey, caption, className }: CoverProps) {
  const visual = useVisual();
  const own = media?.find((m) => m.mimeType.startsWith('image/'));
  const placePhoto = usePlacePhoto(place, visual && !own);
  const [failed, setFailed] = useState(false);
  if (!visual) return null;

  let picture: ReactNode = null;
  let credit: string | null = null;
  if (own && !failed) {
    picture = (
      <img
        className={styles.img}
        src={recordsClient.fileUrl(own.hash)}
        alt={own.alt ?? ''}
        loading="lazy"
        onError={() => setFailed(true)}
      />
    );
    credit = own.alt?.startsWith('Foto: ') ? own.alt : null;
  } else if (placePhoto && !failed) {
    picture = (
      <img
        className={styles.img}
        src={placePhoto.photo.thumbUrl}
        alt=""
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
      />
    );
    credit = `Foto místa: ${placePhoto.place.name.cs}. ${placePhoto.photo.author}, ${placePhoto.photo.license}, Wikimedia Commons`;
  }

  return (
    <span className={cx(styles.cover, className)} data-testid="cover">
      <span
        className={cx(styles.frame, !picture && styles[`fill${fillFor(fillKey)}`])}
        data-picture={picture ? 'photo' : 'fill'}
      >
        {picture ?? (
          <span className={styles.emoji} aria-hidden="true">
            <Glyph symbol={emoji} />
          </span>
        )}
        {caption ? (
          <span className={styles.caption} aria-hidden="true">
            {caption}
          </span>
        ) : null}
      </span>
      {credit ? <span className={styles.credit}>{credit}</span> : null}
    </span>
  );
}
