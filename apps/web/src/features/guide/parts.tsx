import { Button, PlaceIllustration, useToast } from '@beroun/ui';
import { useState } from 'react';
import { Link } from 'react-router';
import { featureByPath } from '../registry';
import { pick, placeById, tripById } from './data';
import { setLang, useLang, useT } from './i18n';
import { togglePlace, toggleTrip, useGuideState, warmPhotos } from './saved';
import { LANGS, type GuidePlace, type GuidePhoto } from './types';
import styles from './Guide.module.css';

/** A photo with its author and licence right under it, or an illustration when there is none. */
export function PlaceVisual({
  place,
  photo,
  label,
}: {
  place: GuidePlace;
  photo?: GuidePhoto;
  label?: string;
}) {
  const [failed, setFailed] = useState(false);
  const shown = photo ?? place.photos[0];
  if (!shown || failed) return <PlaceIllustration kind={place.kind} label={label} />;
  return (
    <img
      src={shown.thumbUrl}
      alt={label ?? ''}
      width={shown.width}
      height={shown.height}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
}

export function PhotoCredit({ photo }: { photo: GuidePhoto }) {
  const { t } = useT();
  return (
    <p className={styles.credit} data-testid="photo-credit">
      {t('photoBy')}: {photo.author},{' '}
      {photo.licenseUrl ? (
        <a href={photo.licenseUrl} target="_blank" rel="noreferrer noopener">
          {photo.license}
        </a>
      ) : (
        photo.license
      )}
      ,{' '}
      <a href={photo.sourceUrl} target="_blank" rel="noreferrer noopener">
        Wikimedia Commons
      </a>
    </p>
  );
}

export function PlaceCard({ place }: { place: GuidePlace }) {
  const { lang } = useT();
  const first = place.photos[0];
  return (
    <li className={styles.card} data-testid="place-card">
      <Link to={`/pruvodce/misto/${place.id}`}>
        <span className={styles.thumb}>
          <PlaceVisual place={place} />
        </span>
        <span className={styles.cardBody}>
          <h3>{pick(place.name, lang)}</h3>
          <p>{place.municipality}</p>
          {first ? (
            <span className={styles.small} data-testid="card-credit">
              © {first.author}, {first.license}
            </span>
          ) : null}
        </span>
      </Link>
    </li>
  );
}

export function SaveButton({ kind, id }: { kind: 'place' | 'trip'; id: string }) {
  const { t } = useT();
  const state = useGuideState();
  const saved = (kind === 'place' ? state.places : state.trips).includes(id);
  return (
    <Button
      variant={saved ? 'primary' : 'outline'}
      size="sm"
      aria-pressed={saved}
      data-testid="save-button"
      onClick={() => {
        if (kind === 'place') togglePlace(id);
        else toggleTrip(id);
        if (!saved) {
          // While there is a signal, let the service worker keep the photos.
          const places =
            kind === 'trip'
              ? (tripById(id)?.stops ?? []).map((stop) => placeById(stop))
              : [placeById(id)];
          warmPhotos(places.flatMap((p) => (p?.photos[0] ? [p.photos[0].thumbUrl] : [])));
        }
      }}
    >
      {saved ? `★ ${t('unsave')}` : `☆ ${t('save')}`}
    </Button>
  );
}

export function ShareButton({ path, title }: { path: string; title: string }) {
  const { t } = useT();
  const toast = useToast();
  return (
    <Button
      variant="outline"
      size="sm"
      data-testid="share-button"
      onClick={() => {
        const url = `${window.location.origin}${path}`;
        if (typeof navigator.share === 'function') {
          void navigator.share({ title, url }).catch(() => undefined);
          return;
        }
        void navigator.clipboard
          ?.writeText(url)
          .then(() => toast.show(t('linkCopied')))
          .catch(() => toast.show(url));
      }}
    >
      {t('share')}
    </Button>
  );
}

export function LangSwitch() {
  const { t } = useT();
  const lang = useLang();
  return (
    <div className={styles.langs} role="group" aria-label={t('language')}>
      {LANGS.map((code) => (
        <button
          key={code}
          type="button"
          className={styles.lang}
          aria-pressed={lang === code}
          disabled={code === 'de'}
          title={code === 'de' ? t('germanSoon') : undefined}
          lang={code}
          onClick={() => setLang(code)}
        >
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

/**
 * Entry slot of the assistant ("Zeptej se Medvěda"). Answers come from package 12;
 * until its feature `assistant` is in the registry, the button says the Bear is not here yet.
 */
export function AskBear({ about }: { about?: string }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const feature = featureByPath('medved');
  const query = about ? `?otazka=${encodeURIComponent(about)}` : '';
  return (
    <div className={styles.stack} data-testid="ask-bear">
      {feature ? (
        <Link className={styles.chip} to={`/app/medved${query}`}>
          🐻 {t('askBear')}
        </Link>
      ) : (
        <>
          <button
            type="button"
            className={styles.chip}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            🐻 {t('askBear')}
          </button>
          {open ? (
            <p className={styles.muted} role="status">
              {t('askBearSoon')}
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
