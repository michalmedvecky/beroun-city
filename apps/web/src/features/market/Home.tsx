import { Button, Card, Switch, useToast } from '@beroun/ui';
import { useMemo, useState } from 'react';
import { Link, NavLink } from 'react-router';
import { useIdentity } from '../../identity/useIdentity';
import { useFriendship } from '../../identity/data';
import { useExchangeCounts, useOffers } from './data';
import {
  OFFER_KINDS,
  isBusinessOffer,
  rankByDistance,
  visibleToReader,
  type OfferKind,
} from './domain';
import { DEMO_PLACES, useReaderLocation } from './location';
import { OfferCard } from './OfferCard';
import { OfferMap } from './OfferMap';
import { describeSubscription, useSubscriptionMatches } from './subscriptions';
import styles from './market.module.css';
import { useNavigate } from 'react-router';
import { AppHead } from '../../visual/AppHead';

export function Tabs() {
  const items = [
    { to: '/app/sousede', label: 'Okolí', end: true },
    { to: '/app/sousede/podniky', label: 'Podniky', end: false },
    { to: '/app/sousede/moje', label: 'Moje', end: false },
  ];
  return (
    <nav className={styles.tabs} aria-label="Sousedé">
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) => `${styles.tab} ${isActive ? styles.tabActive : ''}`}
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}

export function LocationBar() {
  const location = useReaderLocation();
  return (
    <Card title="Kde jsi">
      <div className={styles.stack}>
        <p className={styles.meta} data-testid="location-note">
          {location.point
            ? `${location.label}. Vzdálenosti počítá tvůj telefon, polohu nikam neposílám.`
            : 'Vzdálenosti počítá tvůj telefon. Polohu nikam neposílám, jen podle ní řadím.'}
        </p>
        <div className={styles.row}>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void location.ask()}
            disabled={location.asking}
          >
            {location.asking ? 'Zjišťuju…' : 'Použít polohu telefonu'}
          </Button>
          <label className={styles.label}>
            <span className={styles.meta}>Nebo vyber místo</span>
            <select
              className={styles.select}
              data-testid="place-select"
              value={DEMO_PLACES.find((p) => p.label === location.label)?.id ?? ''}
              onChange={(event) => {
                const place = DEMO_PLACES.find((p) => p.id === event.target.value);
                if (place) location.choose(place);
              }}
            >
              <option value="" disabled>
                Vyber místo
              </option>
              {DEMO_PLACES.map((place) => (
                <option key={place.id} value={place.id}>
                  {place.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        {location.problem ? (
          <p className={styles.error} role="alert">
            {location.problem}
          </p>
        ) : null}
      </div>
    </Card>
  );
}

export default function Home() {
  const toast = useToast();
  const navigate = useNavigate();
  const { identity, tier } = useIdentity();
  const friends = useFriendship(identity).friends;
  const { offers, loaded, error } = useOffers();
  const location = useReaderLocation();
  const [kinds, setKinds] = useState<OfferKind[]>([]);
  const [view, setView] = useState<'list' | 'map'>('list');
  const [selected, setSelected] = useState<string | null>(null);

  const bazaar = useMemo(
    () => offers.filter((o) => !isBusinessOffer(o.record) && visibleToReader(o, identity, friends)),
    [offers, identity, friends],
  );
  const shown = useMemo(
    () => bazaar.filter((o) => !kinds.length || kinds.includes(o.body.kind as OfferKind)),
    [bazaar, kinds],
  );
  const ranked = useMemo(() => rankByDistance(shown, location.point), [shown, location.point]);
  const counts = useExchangeCounts(ranked.slice(0, 60).map((r) => r.item.record.author));
  const matches = useSubscriptionMatches(bazaar, location.point, loaded, (offer) =>
    toast.show(`Odběr: nová nabídka „${offer.body.title}“.`),
  );

  function toggle(kind: OfferKind) {
    setKinds((current) =>
      current.includes(kind) ? current.filter((k) => k !== kind) : [...current, kind],
    );
  }

  const selectedOffer = ranked.find((r) => r.item.hash === selected);

  return (
    <div className={styles.stack}>
      <AppHead
        motif="houses"
        lead={<>Půjčím, daruju, prodám, hledám. Parkování a nabíjení mezi lidmi.</>}
      >
        Sousedé
      </AppHead>
      <Tabs />

      <div className={styles.row}>
        <Link to="/app/sousede/nova" data-testid="new-offer-link">
          <Button variant="accent" tabIndex={-1}>
            Nová nabídka
          </Button>
        </Link>
        <Link to="/app/sousede/odber">
          <Button variant="outline" tabIndex={-1}>
            Odběry
          </Button>
        </Link>
        <Link to="/app/sousede/kod">
          <Button variant="outline" tabIndex={-1}>
            Skenovat kód
          </Button>
        </Link>
      </div>
      {tier === 'anonymous' ? (
        <p className={styles.notice}>
          Jako anonymní si nabídky jen prohlížíš. Psát a reagovat můžeš od stupně návštěvník,
          ověření najdeš v „Já a ověření“.
        </p>
      ) : null}

      <LocationBar />

      {matches.length ? (
        <div className={styles.banner} data-testid="subscription-matches" role="status">
          <strong>Odběr: {matches.length === 1 ? 'něco nového' : `${matches.length}× nové`}</strong>
          <ul className={styles.list}>
            {matches.slice(0, 5).map(({ offer, subscription }) => (
              <li key={`${subscription.id}${offer.hash}`}>
                <Link to={`/app/sousede/nabidka/${offer.hash}`}>{offer.body.title}</Link>{' '}
                <span className={styles.meta}>({describeSubscription(subscription)})</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className={styles.chips} role="group" aria-label="Druh nabídky">
        <button
          type="button"
          className={styles.chip}
          aria-pressed={kinds.length === 0}
          onClick={() => setKinds([])}
        >
          Vše
        </button>
        {OFFER_KINDS.map((k) => (
          <button
            key={k.kind}
            type="button"
            className={styles.chip}
            aria-pressed={kinds.includes(k.kind)}
            onClick={() => toggle(k.kind)}
            data-testid={`filter-${k.kind}`}
          >
            {k.icon} {k.label}
          </button>
        ))}
      </div>

      <Switch
        label="Mapa místo seznamu"
        checked={view === 'map'}
        onChange={(on) => setView(on ? 'map' : 'list')}
      />

      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}

      {view === 'map' ? (
        <>
          <OfferMap
            offers={ranked.map((r) => r.item)}
            reader={location.point}
            selected={selected}
            onSelect={setSelected}
          />
          {selectedOffer ? (
            <ul className={styles.list} aria-label="Vybraná nabídka">
              <OfferCard
                offer={selectedOffer.item}
                meters={selectedOffer.meters}
                exchanges={counts[selectedOffer.item.record.author]}
              />
            </ul>
          ) : null}
        </>
      ) : (
        <ul className={styles.list} data-testid="offer-list" aria-label="Nabídky podle vzdálenosti">
          {ranked.map(({ item, meters }) => (
            <OfferCard
              key={item.hash}
              offer={item}
              meters={meters}
              exchanges={counts[item.record.author]}
            />
          ))}
        </ul>
      )}
      {loaded && !ranked.length ? (
        <p className={styles.lead}>
          Tady zatím nic není. Buď první a{' '}
          <button
            type="button"
            className={styles.chip}
            onClick={() => navigate('/app/sousede/nova')}
          >
            přidej nabídku
          </button>
          .
        </p>
      ) : null}
      {!location.point && ranked.length ? (
        <p className={styles.meta}>Bez polohy jsou nabídky seřazené od nejnovější.</p>
      ) : null}
    </div>
  );
}
