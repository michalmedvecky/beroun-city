import { RecordTypes, type BodyOf } from '@beroun/records';
import { Button, Card, Switch, useToast } from '@beroun/ui';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { identityCall, type ChildView } from '../../identity/api';
import { nameOf, useNicknames } from '../../identity/data';
import { identityStore } from '../../identity/store';
import { useIdentity } from '../../identity/useIdentity';
import { recordsClient } from '../../records/client';
import { useRecords } from '../../records/useRecords';
import { Back, ErrorLine, useAction } from './components';
import styles from './identity.module.css';

const SOURCES: { id: BodyOf<'recipe'>['sources'][number]; label: string }[] = [
  { id: 'city', label: 'Město' },
  { id: 'cityOrgs', label: 'Městské instituce' },
  { id: 'clubs', label: 'Spolky a oddíly' },
  { id: 'businesses', label: 'Podniky' },
  { id: 'friends', label: 'Kámoši' },
  { id: 'friendsOfFriends', label: 'Kámoši kámošů' },
  { id: 'imported', label: 'Převzatý obsah' },
  { id: 'tourists', label: 'Turisté' },
];

function ChildCard({ child, reload }: { child: ChildView; reload: () => void }) {
  const { create } = useRecords();
  const toast = useToast();
  const action = useAction();
  const settings = child.settings ?? {
    child: child.identity,
    approveFriends: true,
    allowOfferReactions: false,
    approvedFriends: [],
  };
  const [approveFriends, setApproveFriends] = useState(settings.approveFriends);
  const [allowReactions, setAllowReactions] = useState(settings.allowOfferReactions);
  const [sources, setSources] = useState<string[]>(['city', 'cityOrgs', 'clubs', 'friends']);
  const [locked, setLocked] = useState(true);
  const names = useNicknames(child.friends.map((f) => f.identity));

  async function saveSettings(approved: string[]) {
    await create(
      'guardianSettings',
      {
        child: child.identity,
        approveFriends,
        allowOfferReactions: allowReactions,
        approvedFriends: approved,
      },
      { visibility: 'private', audience: [child.identity] },
    );
    reload();
  }

  const approved = new Set(settings.approvedFriends);

  return (
    <Card title={child.nickname ?? 'Dítě'} data-testid="child-card">
      <h3>Kámoši a reakce</h3>
      <Switch
        label="Kámoše musím schválit já"
        checked={approveFriends}
        onChange={setApproveFriends}
      />
      <Switch
        label="Dítě smí reagovat na nabídky"
        checked={allowReactions}
        onChange={setAllowReactions}
      />
      <Button
        variant="accent"
        disabled={action.busy}
        onClick={() =>
          void action.run(async () => {
            await saveSettings([...approved]);
            toast.show('Nastavení je uložené.');
          })
        }
        data-testid="save-settings"
      >
        Uložit nastavení
      </Button>

      <h3>Kámoši dítěte</h3>
      {child.friends.length === 0 ? (
        <p className={styles.meta}>Zatím žádní.</p>
      ) : (
        <ul className={styles.list} data-testid="child-friends">
          {child.friends.map((friend) => (
            <li key={friend.identity} className={styles.item}>
              <strong>{friend.nickname ?? nameOf(names, friend.identity)}</strong>
              {approved.has(friend.identity) ? (
                <span className={styles.ok}>schválený</span>
              ) : (
                <Button
                  size="sm"
                  variant="accent"
                  disabled={action.busy}
                  onClick={() =>
                    void action.run(async () => {
                      await saveSettings([...approved, friend.identity]);
                      toast.show('Kámoš je schválený.');
                    })
                  }
                >
                  Schválit
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      <h3>Recept feedu</h3>
      <p className={styles.meta}>
        Odkud se dítěti skládá feed. Podepíšeš ho ty a můžeš ho zamknout.
      </p>
      <ul className={styles.list}>
        {SOURCES.map((source) => (
          <li key={source.id}>
            <label className={styles.choice}>
              <input
                type="checkbox"
                checked={sources.includes(source.id)}
                onChange={(e) =>
                  setSources((current) =>
                    e.target.checked
                      ? [...current, source.id]
                      : current.filter((s) => s !== source.id),
                  )
                }
              />
              {source.label}
            </label>
          </li>
        ))}
      </ul>
      <Switch label="Zamknout, dítě ho nezmění" checked={locked} onChange={setLocked} />
      <Button
        variant="outline"
        disabled={action.busy}
        onClick={() =>
          void action.run(async () => {
            await create('recipe', {
              sources,
              order: 'newest',
              forIdentity: child.identity,
              locked,
            });
            toast.show('Recept je podepsaný.');
          })
        }
        data-testid="save-recipe"
      >
        Podepsat recept
      </Button>
      <ErrorLine error={action.error} />
    </Card>
  );
}

export default function Children() {
  const identity = useIdentity();
  const [children, setChildren] = useState<ChildView[] | null>(null);
  const [mine, setMine] = useState<BodyOf<'guardianSettings'> | null>(null);
  const guardian = identity.credentials[identity.instance]?.guardian;

  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (identity.status !== 'ready' || !identity.identity) return;
    let active = true;
    const me = identity.identity;
    identityStore
      .current()
      .then((who) =>
        identityCall<{ children: ChildView[] }>(
          who,
          'GET',
          `/children?instance=${encodeURIComponent(identity.instance)}`,
        ),
      )
      .then(async (res) => {
        const own = await recordsClient.query({
          type: RecordTypes.guardianSettings.type,
          subject: me,
          limit: 1,
        });
        if (!active) return;
        setChildren(res.children);
        setMine((own.items[0]?.record.body as BodyOf<'guardianSettings'> | undefined) ?? null);
      })
      .catch(() => active && setChildren([]));
    return () => {
      active = false;
    };
  }, [identity.identity, identity.instance, identity.status, tick]);

  return (
    <div className={styles.stack}>
      <Back />
      <h1 className={styles.title}>Dítě a rodič</h1>
      {guardian ? (
        <Card title="Tvůj dětský účet">
          <p className={styles.meta}>Rodič nastavil:</p>
          <ul className={styles.list} data-testid="my-guardian-settings">
            <li className={styles.item}>
              Kámoše schvaluje rodič:{' '}
              <strong>{mine ? (mine.approveFriends ? 'ano' : 'ne') : 'zatím nenastaveno'}</strong>
            </li>
            <li className={styles.item}>
              Reakce na nabídky:{' '}
              <strong>
                {mine ? (mine.allowOfferReactions ? 'smíš' : 'zatím nesmíš') : 'zatím nenastaveno'}
              </strong>
            </li>
          </ul>
        </Card>
      ) : null}
      <Card title="Děti, které jsi potvrdil(a)">
        <p className={styles.meta}>
          Dítě ukáže kód (Ověřit se → Přes rodiče), ty ho potvrdíš v{' '}
          <Link to="/app/identita/potvrdit">Potvrdit někoho</Link>.
        </p>
        {children === null ? <p className={styles.meta}>Načítám…</p> : null}
        {children?.length === 0 ? <p className={styles.meta}>Zatím žádné.</p> : null}
      </Card>
      {children?.map((child) => (
        <ChildCard key={child.identity} child={child} reload={() => setTick((n) => n + 1)} />
      ))}
    </div>
  );
}
