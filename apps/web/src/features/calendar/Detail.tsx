import { RecordTypes, type BodyOf } from '@beroun/records';
import { Button, Card, Tag, useToast } from '@beroun/ui';
import { useState } from 'react';
import { useParams } from 'react-router';
import { useFriendship } from '../../identity/data';
import { useIdentity } from '../../identity/useIdentity';
import { recordsClient } from '../../records/client';
import { useRecords } from '../../records/useRecords';
import {
  Back,
  ErrorLine,
  bodyOf,
  formatWhen,
  styles,
  useAction,
  useRecordList,
} from '../clubs/shared';
import { SOURCES, useEvents, useGoing } from './data';
import { Cover } from '../../visual/Cover';
import { EventTicket } from '../../visual/EventTicket';
import { eventEmoji } from './picture';
import { buildIcs } from './ics';

function downloadIcs(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${name.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 40) || 'akce'}.ics`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Album({ event, hash, going }: { event: string; hash: string; going: boolean }) {
  const { create } = useRecords();
  const toast = useToast();
  const action = useAction();
  const [alt, setAlt] = useState('');
  const posts = useRecordList(
    { type: RecordTypes.post.type, instance: ['beroun', 'kralovy-dvur'], limit: 200 },
    { watch: [RecordTypes.post.type], pages: 2 },
  );
  const photos = posts.items.filter(
    (item) => bodyOf<BodyOf<'post'>>(item).context === `album:${hash}`,
  );

  async function upload(file: File | undefined) {
    if (!file) return;
    const info = await recordsClient.uploadFile(file);
    await create(
      'post',
      {
        text: alt.trim() || 'Foto z akce',
        media: [
          {
            hash: info.hash,
            mimeType: info.mimeType,
            size: info.size,
            ...(alt.trim() ? { alt: alt.trim() } : {}),
          },
        ],
        context: `album:${hash}`,
      },
      { instance: event },
    );
    setAlt('');
    posts.reload();
    toast.show('Fotka je v albu.');
  }

  return (
    <Card title="Album po akci">
      {photos.length === 0 ? <p className={styles.meta}>V albu zatím nic není.</p> : null}
      <div className={styles.photos} data-testid="album">
        {photos.map((item) =>
          (bodyOf<BodyOf<'post'>>(item).media ?? []).map((m) => (
            <img
              key={m.hash}
              className={styles.photo}
              src={recordsClient.fileUrl(m.hash)}
              alt={m.alt ?? 'Fotka z akce'}
              loading="lazy"
            />
          )),
        )}
      </div>
      {going ? (
        <div className={styles.stack}>
          <label className={styles.label}>
            Popis fotky (pro čtečky)
            <input className={styles.select} value={alt} onChange={(e) => setAlt(e.target.value)} />
          </label>
          <label className={styles.label}>
            Přidat fotku
            <input
              type="file"
              accept="image/*"
              data-testid="album-file"
              disabled={action.busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                void action.run(() => upload(file));
              }}
            />
          </label>
          <ErrorLine error={action.error} />
          <p className={styles.meta}>Album zmizí jako každý příspěvek, za 90 dní.</p>
        </div>
      ) : (
        <p className={styles.meta}>Fotky přidávají ti, kdo na akci šli („Jdu taky“).</p>
      )}
    </Card>
  );
}

export default function Detail() {
  const { hash = '' } = useParams();
  const { identity, tier } = useIdentity();
  const { events, loaded } = useEvents();
  const { going, reload } = useGoing(hash);
  const { create } = useRecords();
  const friendship = useFriendship(identity);
  const toast = useToast();
  const action = useAction();
  const [now] = useState(() => Date.now());
  const event = events.find((e) => e.item.hash === hash);

  if (!event) {
    return (
      <div className={styles.stack}>
        <Back to="/app/kalendar">Kalendář</Back>
        <p className={styles.lead}>
          {loaded ? 'Tahle akce tu není, nebo už skončila.' : 'Načítám…'}
        </p>
      </div>
    );
  }
  const { body } = event;
  const started = Date.parse(body.startsAt) <= now;

  async function setGoing(status: 'going' | 'notGoing') {
    await create(
      'attendance',
      { event: hash, status },
      {
        visibility: 'private',
        audience: friendship.friends,
        instance: event?.item.record.instance,
      },
    );
    reload();
    toast.show(status === 'going' ? 'Jdeš taky. Kámoši to uvidí.' : 'Dobře, už nejdeš.');
  }

  return (
    <div className={styles.stack}>
      <Back to="/app/kalendar">Kalendář</Back>
      <Cover
        media={body.media}
        place={body.place?.name}
        emoji={eventEmoji(event)}
        fillKey={event.source + body.title}
      />
      <h1 className={styles.title}>{body.title}</h1>
      <EventTicket
        startsAt={body.startsAt}
        when={`${formatWhen(body.startsAt)}${body.endsAt ? ` až ${formatWhen(body.endsAt)}` : ''}`}
        where={
          body.place ? `${body.place.name} · ${event.item.instanceName}` : event.item.instanceName
        }
      />
      <div className={styles.row}>
        <Tag tone={event.source === 'opendata' ? 'warn' : 'neutral'}>{SOURCES[event.source]}</Tag>
        {body.audience
          ?.filter((a) => !a.startsWith('ulice:'))
          .map((a) => (
            <Tag key={a}>{a}</Tag>
          ))}
      </div>
      {body.text ? <p>{body.text}</p> : null}
      <p className={styles.meta} data-testid="event-source">
        Zdroj: {event.sourceName}
        {event.sourceUrl ? (
          <>
            {' '}
            (
            <a href={event.sourceUrl} rel="noreferrer noopener" target="_blank">
              odkaz
            </a>
            )
          </>
        ) : null}
      </p>

      <Card title="Jdu taky">
        <div aria-live="polite" data-testid="going-panel">
          {going ? (
            <>
              {going.friends.length ? (
                <p>
                  Jdou kámoši:{' '}
                  <strong data-testid="going-friends">
                    {going.friends.map((f) => f.nickname ?? 'kámoš').join(', ')}
                  </strong>
                </p>
              ) : (
                <p className={styles.meta}>Zatím nejde nikdo z tvých kámošů.</p>
              )}
              <p className={styles.meta} data-testid="going-others">
                Dalších lidí: {going.others}
              </p>
            </>
          ) : (
            <p className={styles.meta}>Načítám…</p>
          )}
        </div>
        {tier === 'anonymous' ? (
          <p className={styles.meta}>„Jdu taky“ píše ověřený člověk. Ověř se v Já a ověření.</p>
        ) : (
          <Button
            variant={going?.me ? 'outline' : 'accent'}
            disabled={action.busy}
            data-testid="going-toggle"
            onClick={() => void action.run(() => setGoing(going?.me ? 'notGoing' : 'going'))}
          >
            {going?.me ? 'Už nejdu' : 'Jdu taky'}
          </Button>
        )}
        <ErrorLine error={action.error} />
        <p className={styles.meta}>
          Jdu taky vidí jen tvoji kámoši. Ostatní z toho znají jen počet.
        </p>
      </Card>

      <Button
        variant="outline"
        onClick={() =>
          downloadIcs(body.title, buildIcs(body, { uid: hash.slice(0, 32), url: event.sourceUrl }))
        }
        data-testid="ics-download"
      >
        Přidat do kalendáře v telefonu (.ics)
      </Button>

      {started ? (
        <Album event={event.item.record.instance} hash={hash} going={going?.me === true} />
      ) : null}
    </div>
  );
}
