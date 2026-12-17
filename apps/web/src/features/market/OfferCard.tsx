import { Tag } from '@beroun/ui';
import { Link } from 'react-router';
import { recordsClient } from '../../records/client';
import { Cover } from '../../visual/Cover';
import { exchangeWord } from './data';
import { formatDistance, formatMoney, isFriendOffer, kindInfo, type OfferView } from './domain';
import styles from './market.module.css';
import { useName } from './ui';

export function OfferCard({
  offer,
  meters,
  exchanges,
}: {
  offer: OfferView;
  meters: number | null;
  exchanges?: number;
}) {
  const info = kindInfo(offer.body.kind);
  const author = useName(offer.record.author);
  const photo = offer.body.media?.find((m) => m.mimeType.startsWith('image/'));
  const charger = offer.body.charger;
  return (
    <li>
      <Link
        to={`/app/sousede/nabidka/${offer.hash}`}
        className={styles.offer}
        data-testid="offer-card"
        data-instance={offer.instance}
      >
        <Cover
          className={styles.cover}
          media={offer.body.media}
          emoji={info.icon}
          fillKey={offer.body.kind + offer.hash}
        />
        <span className={styles.offerIcon} aria-hidden="true">
          {info.icon}
        </span>
        <span className={styles.offerBody}>
          <span className={styles.offerTitle}>{offer.body.title}</span>
          <span className={styles.row}>
            <Tag tone="accent">{info.label}</Tag>
            <Tag>{offer.instanceName}</Tag>
            {isFriendOffer(offer.body) ? <Tag tone="warn">jen kámoši</Tag> : null}
            {charger ? <Tag tone="success">sdílená nabíječka</Tag> : null}
          </span>
          {photo ? (
            <img
              className={styles.thumb}
              src={recordsClient.fileUrl(photo.hash)}
              alt={photo.alt ?? offer.body.title}
              loading="lazy"
            />
          ) : null}
          <span className={styles.meta}>
            {formatDistance(meters)} · {author}
            {exchanges !== undefined ? ` · ${exchangeWord(exchanges)}` : ''}
          </span>
          {offer.body.price || charger ? (
            <span className={styles.meta}>
              {charger ? `${formatMoney(charger.pricePerKwh)} za kWh` : offer.body.price}
            </span>
          ) : null}
        </span>
      </Link>
    </li>
  );
}
