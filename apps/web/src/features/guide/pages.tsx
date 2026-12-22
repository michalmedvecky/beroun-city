import { Button, Card, Icon, PlaceIllustration, Tag } from '@beroun/ui';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { MapView, type MapPin } from '../defects/MapView';
import { BadgeSlot, NearbyEvents } from './Extras';
import { GetThere } from './GetThere';
import {
  GROUPS,
  LAYERS,
  LAYER_TONE,
  PLACES,
  TRIPS,
  fold,
  groupById,
  layerOf,
  micro,
  nearby,
  pick,
  placeById,
  placesOfGroup,
  tripById,
  tripKm,
  tripsOfGroup,
  type LayerId,
} from './data';
import { useT } from './i18n';
import { AskBear, PhotoCredit, PlaceCard, PlaceVisual, SaveButton, ShareButton } from './parts';
import { setGroup, useGuideState } from './saved';
import type { GroupId, GuidePlace, GuideTrip } from './types';
import styles from './Guide.module.css';

const DISTRICT_CENTER = { lat: 49_930_000, lon: 14_020_000 };
const DISTRICT_SPAN = { lat: 240_000, lon: 420_000 };

// ------------------------------------------------------------------ pieces

export function GroupPicker() {
  const { t, lang } = useT();
  const { group } = useGuideState();
  return (
    <div className={styles.stack}>
      <h2 className={styles.h2} id="who">
        {t('whoAreYou')}
      </h2>
      <div className={styles.chips} role="radiogroup" aria-labelledby="who">
        {GROUPS.map((g) => (
          <button
            key={g.id}
            type="button"
            role="radio"
            aria-checked={group === g.id}
            className={styles.chip}
            data-testid={`group-${g.id}`}
            onClick={() => setGroup(group === g.id ? null : g.id)}
          >
            <span aria-hidden="true">{g.icon}</span> {pick(g.name, lang)}
          </button>
        ))}
      </div>
    </div>
  );
}

export function TripCard({ trip }: { trip: GuideTrip }) {
  const { t, lang } = useT();
  const first = placeById(trip.stops[0]);
  return (
    <li className={styles.card} data-testid="trip-card">
      <Link to={`/pruvodce/vylet/${trip.id}`}>
        <span className={styles.thumb}>
          {first ? <PlaceVisual place={first} /> : <PlaceIllustration kind="nature" />}
        </span>
        <span className={styles.cardBody}>
          <h3>{pick(trip.title, lang)}</h3>
          <p>
            {t(trip.length === 'half' ? 'halfDay' : 'fullDay')}, {trip.hours} {t('hours')},{' '}
            {t(trip.difficulty)}
          </p>
        </span>
      </Link>
    </li>
  );
}

function Legend() {
  const { t } = useT();
  return (
    <ul className={styles.legend} aria-label={t('layers')}>
      {LAYERS.map((layer) => (
        <li key={layer}>
          <span className={styles.dot} style={{ background: `var(${LAYER_TONE[layer]})` }} />
          {t(layer)}
        </li>
      ))}
    </ul>
  );
}

// ------------------------------------------------------------------ home

export function Home() {
  const { t, lang } = useT();
  const { group } = useGuideState();
  const info = group ? groupById(group) : null;
  const tips = info ? placesOfGroup(info.id).slice(0, 5) : PLACES.slice(0, 5);
  const trips = info
    ? tripsOfGroup(info.id)
    : TRIPS.filter((x) => x.id.endsWith('-beroun')).slice(0, 2);
  return (
    <>
      <section className={styles.hero} data-testid="guide-hero">
        <h1>{info ? `${info.icon} ${pick(info.name, lang)}` : t('heroTitle')}</h1>
        <p>{info ? pick(info.intro, lang) : t('heroText')}</p>
      </section>
      <GroupPicker />
      {info ? (
        <p className={styles.muted} data-testid="group-tip">
          💡 {pick(info.tip, lang)}
        </p>
      ) : null}
      <h2 className={styles.h2}>{t('trips')}</h2>
      <ul className={styles.cards} data-testid="trip-list">
        {trips.map((trip) => (
          <TripCard key={trip.id} trip={trip} />
        ))}
      </ul>
      <h2 className={styles.h2}>{t('tips')}</h2>
      <ul className={styles.cards} data-testid="tip-list">
        {tips.map((p) => (
          <PlaceCard key={p.id} place={p} />
        ))}
      </ul>
      <p>
        <Link className={styles.link} to="/pruvodce/mista">
          {t('allPlaces')} ({PLACES.length}) →
        </Link>
      </p>
      <AskBear />
      <Card title={t('outside')}>
        <p className={styles.muted}>{t('outsideText')}</p>
      </Card>
    </>
  );
}

// ------------------------------------------------------------------ list

export function PlacesPage() {
  const { t, lang } = useT();
  const [query, setQuery] = useState('');
  const { group } = useGuideState();
  const [only, setOnly] = useState(false);
  const list = useMemo(() => {
    const q = fold(query.trim());
    return PLACES.filter(
      (p) =>
        (!only || !group || p.groups.includes(group)) &&
        (!q || fold(`${p.name.cs} ${p.name.en} ${p.municipality}`).includes(q)),
    );
  }, [query, only, group]);
  return (
    <>
      <h1 className={styles.h2}>{t('allPlaces')}</h1>
      <input
        className={styles.search}
        type="search"
        aria-label={t('search')}
        placeholder={t('search')}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {group ? (
        <button
          type="button"
          className={styles.chip}
          aria-pressed={only}
          onClick={() => setOnly(!only)}
        >
          {t('onlyMyGroup')}: {pick(groupById(group).name, lang)}
        </button>
      ) : null}
      <p className={styles.small} role="status">
        {list.length} {t('places')}
      </p>
      <ul className={styles.cards} data-testid="place-list">
        {list.map((p) => (
          <PlaceCard key={p.id} place={p} />
        ))}
      </ul>
      {list.length === 0 ? <p className={styles.muted}>{t('nothingFound')}</p> : null}
    </>
  );
}

// ------------------------------------------------------------------ map

export function MapPage() {
  const { t, lang } = useT();
  const { group } = useGuideState();
  const [layers, setLayers] = useState<Set<LayerId>>(new Set(LAYERS));
  const [only, setOnly] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  const visible = PLACES.filter(
    (p) => layers.has(layerOf(p)) && (!only || !group || p.groups.includes(group)),
  );
  const pins: MapPin[] = visible.map((p) => ({
    id: p.id,
    ...micro(p.location),
    tone: LAYER_TONE[layerOf(p)],
    label: pick(p.name, lang),
  }));
  const chosen = placeById(selected ?? undefined);
  const toggle = (layer: LayerId) => {
    const next = new Set(layers);
    if (next.has(layer)) next.delete(layer);
    else next.add(layer);
    setLayers(next);
  };
  return (
    <>
      <h1 className={styles.h2}>{t('mapOfDistrict')}</h1>
      <div className={styles.chips} role="group" aria-label={t('layers')}>
        {LAYERS.map((layer) => (
          <button
            key={layer}
            type="button"
            className={styles.chip}
            aria-pressed={layers.has(layer)}
            data-testid={`layer-${layer}`}
            onClick={() => toggle(layer)}
          >
            <span className={styles.dot} style={{ background: `var(${LAYER_TONE[layer]})` }} />
            {t(layer)}
          </button>
        ))}
        {group ? (
          <button
            type="button"
            className={styles.chip}
            aria-pressed={only}
            data-testid="layer-group"
            onClick={() => setOnly(!only)}
          >
            {t('onlyMyGroup')}
          </button>
        ) : null}
      </div>
      <div className={styles.mapBox} data-testid="guide-map" data-pins={pins.length}>
        <MapView
          pins={pins}
          selectedId={selected}
          onSelect={setSelected}
          center={DISTRICT_CENTER}
          zoom={9.4}
          span={DISTRICT_SPAN}
          label={t('mapOfDistrict')}
        />
      </div>
      <p className={styles.small}>
        {pins.length} {t('places')}
      </p>
      {chosen ? (
        <ul className={styles.cards}>
          <PlaceCard place={chosen} />
        </ul>
      ) : null}
      <Legend />
      <h2 className={styles.h2}>{t('list')}</h2>
      <ul className={styles.cards} data-testid="map-list">
        {visible.map((p) => (
          <PlaceCard key={p.id} place={p} />
        ))}
      </ul>
    </>
  );
}

// ------------------------------------------------------------------ place

export function PlaceDetail() {
  const { id } = useParams();
  const { t, lang } = useT();
  const place = placeById(id);
  if (!place) return <NotFound text={t('notFound')} />;
  const near = nearby(place);
  const name = pick(place.name, lang);
  return (
    <>
      <Back />
      <div className={styles.place} data-testid="place-photos">
        <div className={styles.placeHero}>
          <div className={styles.placeHeroPhoto}>
            {place.photos.length === 0 ? (
              <PlaceIllustration kind={place.kind} label={name} />
            ) : (
              <PlaceVisual
                place={place}
                photo={place.photos[0]}
                label={place.photos[0]?.caption || name}
              />
            )}
          </div>
          <div className={styles.placeHeroText}>
            <p className={styles.placeKicker}>
              <Icon name="pin" /> {place.municipality}
            </p>
            <h1 data-testid="place-title">{name}</h1>
            <p>{place.groups.map((g) => pick(groupById(g).name, lang)).join(' · ')}</p>
          </div>
        </div>
        {place.photos[0] ? (
          <PhotoCredit photo={place.photos[0]} />
        ) : (
          <p className={styles.credit}>{t('noPhoto')}</p>
        )}
        {place.photos.length > 1 ? (
          <div className={styles.thumbs}>
            {place.photos.slice(1).map((photo) => (
              <figure key={photo.file} className={styles.thumb}>
                <div className={styles.photo}>
                  <PlaceVisual place={place} photo={photo} label={photo.caption || name} />
                </div>
                <figcaption>
                  <PhotoCredit photo={photo} />
                </figcaption>
              </figure>
            ))}
          </div>
        ) : null}
      </div>
      <div className={styles.row}>
        <SaveButton kind="place" id={place.id} />
        <ShareButton path={`/pruvodce/misto/${place.id}`} title={name} />
      </div>
      <Card>
        <p style={{ margin: 0 }}>{pick(place.text, lang)}</p>
      </Card>
      <Card title={t('getThere')}>
        <GetThere place={place} />
      </Card>
      <Card title={t('practical')}>
        <ul className={styles.facts}>
          <li>
            {place.officialUrl ? (
              <a
                className={styles.link}
                href={place.officialUrl}
                target="_blank"
                rel="noreferrer noopener"
              >
                {t('officialSite')} →
              </a>
            ) : (
              t('noOfficialSite')
            )}
          </li>
          <li>{t('hoursNote')}</li>
          {place.locationSource === 'estimate' ? <li>{t('locationEstimate')}</li> : null}
        </ul>
      </Card>
      {near.length ? (
        <>
          <h2 className={styles.h2}>{t('nearby')}</h2>
          <ul className={styles.cards}>
            {near.map((p) => (
              <PlaceCard key={p.id} place={p} />
            ))}
          </ul>
        </>
      ) : null}
      <Card title={t('events')}>
        <NearbyEvents place={place} />
      </Card>
      <Card title={t('badge')}>
        <BadgeSlot place={place} />
      </Card>
      <AskBear about={name} />
      <Card title={t('source')}>
        <ul className={styles.facts}>
          {place.sources.map((s) => (
            <li key={s.url}>
              <a className={styles.link} href={s.url} target="_blank" rel="noreferrer noopener">
                {s.name}
              </a>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}

// ------------------------------------------------------------------ trip

export function TripDetail() {
  const { id } = useParams();
  const { t, lang } = useT();
  const trip = tripById(id);
  if (!trip) return <NotFound text={t('tripNotFound')} />;
  const stops = trip.stops.map((s) => placeById(s)).filter((p): p is GuidePlace => !!p);
  const line = stops.map((p) => micro(p.location));
  const pins: MapPin[] = stops.map((p, i) => ({
    id: p.id,
    ...micro(p.location),
    tone: LAYER_TONE[layerOf(p)],
    label: `${i + 1}. ${pick(p.name, lang)}`,
  }));
  const middle = {
    lat: Math.round(line.reduce((s, p) => s + p.lat, 0) / Math.max(1, line.length)),
    lon: Math.round(line.reduce((s, p) => s + p.lon, 0) / Math.max(1, line.length)),
  };
  const spanLat = Math.max(...line.map((p) => Math.abs(p.lat - middle.lat)), 4_000) * 2.6;
  const spanLon = Math.max(...line.map((p) => Math.abs(p.lon - middle.lon)), 6_000) * 2.6;
  const title = pick(trip.title, lang);
  return (
    <>
      <Back />
      <h1 className={styles.h2} data-testid="trip-title">
        {title}
      </h1>
      <p className={styles.muted}>{pick(trip.summary, lang)}</p>
      <div className={styles.row}>
        <Tag>{t(trip.length === 'half' ? 'halfDay' : 'fullDay')}</Tag>
        <Tag>
          {trip.hours} {t('hours')}
        </Tag>
        <Tag tone="warn">{t(trip.difficulty)}</Tag>
        <Tag>{t('kmEstimate', { n: tripKm(trip) })}</Tag>
      </div>
      <div className={styles.row}>
        <SaveButton kind="trip" id={trip.id} />
        <ShareButton path={`/pruvodce/vylet/${trip.id}`} title={title} />
      </div>
      <Card title={t('getThere')}>
        <p style={{ margin: 0 }} data-testid="trip-transport">
          {pick(trip.transport, lang)}
        </p>
      </Card>
      <Card title={t('stops')}>
        <ol className={styles.stops} data-testid="trip-stops">
          {stops.map((p) => (
            <li key={p.id}>
              <span>
                <Link className={styles.link} to={`/pruvodce/misto/${p.id}`}>
                  {pick(p.name, lang)}
                </Link>
                <br />
                <span className={styles.small}>{pick(p.text, lang)}</span>
              </span>
            </li>
          ))}
        </ol>
      </Card>
      <div className={styles.mapBox} data-testid="trip-map">
        <MapView
          pins={pins}
          line={line}
          center={middle}
          zoom={11}
          span={{ lat: spanLat, lon: spanLon }}
          label={t('mapFor')}
        />
        <p className={styles.small}>{t('stopsOnMap')}</p>
      </div>
      <AskBear about={title} />
    </>
  );
}

// ------------------------------------------------------------------ saved

export function SavedPage() {
  const { t } = useT();
  const state = useGuideState();
  const places = state.places.map((id) => placeById(id)).filter((p): p is GuidePlace => !!p);
  const trips = state.trips.map((id) => tripById(id)).filter((x): x is GuideTrip => !!x);
  return (
    <>
      <h1 className={styles.h2}>{t('saved')}</h1>
      <p className={styles.muted}>{t('savedNote')}</p>
      {places.length + trips.length === 0 ? (
        <p data-testid="saved-empty">{t('savedEmpty')}</p>
      ) : null}
      {trips.length ? (
        <ul className={styles.cards} data-testid="saved-trips">
          {trips.map((trip) => (
            <TripCard key={trip.id} trip={trip} />
          ))}
        </ul>
      ) : null}
      {places.length ? (
        <ul className={styles.cards} data-testid="saved-places">
          {places.map((p) => (
            <PlaceCard key={p.id} place={p} />
          ))}
        </ul>
      ) : null}
    </>
  );
}

// ------------------------------------------------------------------ small

function Back() {
  const { t } = useT();
  return (
    <p style={{ margin: 0 }}>
      <Link className={styles.link} to="/pruvodce">
        ← {t('home')}
      </Link>
    </p>
  );
}

function NotFound({ text }: { text: string }) {
  return (
    <Card>
      <p>{text}</p>
      <Link to="/pruvodce">
        <Button variant="outline">←</Button>
      </Link>
    </Card>
  );
}

export type { GroupId };
