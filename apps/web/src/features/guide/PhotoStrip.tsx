import { Link } from 'react-router';
import { placeById } from './data';
import { PlaceVisual } from './parts';
import styles from './PhotoStrip.module.css';

/** Places shown on the home screens of the app and of the city web. */
const DEFAULT_IDS = [
  'husovo-namesti',
  'mestska-hora',
  'berounka-reka',
  'plzenska-brana',
  'karlstejn-hrad',
  'konepruske-jeskyne',
  'velka-amerika',
  'svaty-jan-klaster',
] as const;

/**
 * A row of photo cards that leads into the guide. Every photo carries its author
 * and licence on the card (photos come from Wikimedia Commons).
 */
export default function PhotoStrip({
  title = 'Kam vyrazit',
  ids = DEFAULT_IDS,
}: {
  title?: string;
  ids?: readonly string[];
}) {
  const places = ids.flatMap((id) => {
    const place = placeById(id);
    return place?.photos[0] ? [place] : [];
  });
  if (places.length === 0) return null;
  return (
    <section aria-label={title} data-testid="photo-strip">
      <div className={styles.head}>
        <h2 className={styles.title}>{title}</h2>
        <Link to="/pruvodce" className={styles.all}>
          Celý průvodce
        </Link>
      </div>
      <ul className={styles.strip}>
        {places.map((place) => {
          const photo = place.photos[0]!;
          return (
            <li key={place.id} className={styles.item}>
              <Link to={`/pruvodce/misto/${place.id}`} className={styles.card}>
                <PlaceVisual place={place} photo={photo} />
                <span className={styles.caption}>
                  <strong>{place.name.cs}</strong>
                  <span>{place.municipality}</span>
                </span>
              </Link>
              <p className={styles.credit}>
                Foto: {photo.author}, {photo.license}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
