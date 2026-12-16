import {
  BADGE_CODE_KIND,
  BADGE_CODE_SECONDS,
  RecordTypes,
  createSignedCode,
  type BadgeCodeData,
} from '@beroun/records';
import { Button, Card, Field } from '@beroun/ui';
import { useState } from 'react';
import { CODE_KINDS, checkPersonCode, type PersonCodeData } from '../../identity/codes';
import { identityStore } from '../../identity/store';
import { useRecords } from '../../records/useRecords';
import {
  CodeInput,
  ErrorLine,
  ShownCode,
  bodyOf,
  styles,
  useAction,
  useInstitutions,
  useMyInstitutions,
  useRecordList,
} from '../clubs/shared';
import type { ChallengeBody } from './data';

/** The organizer's screen: a code that changes every few seconds, for a phone or a screen. */
export default function Organizer() {
  const { instance } = useRecords();
  const mine = useMyInstitutions();
  const institutions = useInstitutions(instance);
  const action = useAction();
  const options = mine
    .map((m) => ({
      id: m.institution,
      name: institutions.find((i) => i.id === m.institution)?.name,
    }))
    .filter((o): o is { id: string; name: string } => !!o.name);
  const [institution, setInstitution] = useState('');
  const issuer = institution || options[0]?.id || '';
  const challenges = useRecordList(
    issuer ? { type: RecordTypes.challenge.type, actingFor: issuer, limit: 50 } : null,
  );
  const [challengeHash, setChallengeHash] = useState('');
  const [badgeId, setBadgeId] = useState('u-toho');
  const [badgeTitle, setBadgeTitle] = useState('Byl jsem u toho');
  const [big, setBig] = useState(false);
  const [person, setPerson] = useState<{ code: string; name: string } | null>(null);

  const chosen = challenges.items.find((i) => i.hash === challengeHash);
  const challengeBadges = chosen ? bodyOf<ChallengeBody>(chosen).badges : [];

  const make = async (to?: string, ttl = BADGE_CODE_SECONDS) => {
    const who = await identityStore.current();
    const data: BadgeCodeData = {
      issuer,
      badge: badgeId,
      title: badgeTitle,
      ...(chosen ? { challenge: chosen.hash } : {}),
      ...(to ? { to } : {}),
    };
    return createSignedCode(BADGE_CODE_KIND, data, who.signer, { ttlSeconds: ttl });
  };

  async function forPerson(code: string) {
    const checked = await checkPersonCode<PersonCodeData>(code, CODE_KINDS.friend);
    setPerson({
      code: await make(checked.data.identity, 120),
      name: checked.data.nickname ?? 'člověk',
    });
  }

  if (!options.length) {
    return (
      <p className={styles.notice} role="status">
        Odznaky vydává člen instituce nebo spolku. Přepni se v přepínači rolí třeba na Trenéra (SK
        Pokusný Beroun), nebo se nech přidat do spolku.
      </p>
    );
  }

  return (
    <div className={styles.stack}>
      <p className={styles.lead}>
        Ukaž kód na telefonu nebo na plátně. Mění se každých pár vteřin, takže ho nejde vyfotit a
        poslat dál.
      </p>
      <Card title="Co se dává">
        <label className={styles.label}>
          Za koho
          <select
            className={styles.select}
            value={issuer}
            onChange={(e) => {
              setInstitution(e.target.value);
              setChallengeHash('');
            }}
            data-testid="issuer"
          >
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.label}>
          Výzva
          <select
            className={styles.select}
            value={challengeHash}
            onChange={(e) => {
              setChallengeHash(e.target.value);
              const first = challenges.items.find((i) => i.hash === e.target.value);
              const badge = first ? bodyOf<ChallengeBody>(first).badges[0] : null;
              if (badge) {
                setBadgeId(badge.id);
                setBadgeTitle(badge.title);
              }
            }}
          >
            <option value="">Bez výzvy („byl jsem u toho“)</option>
            {challenges.items.map((i) => (
              <option key={i.hash} value={i.hash}>
                {bodyOf<ChallengeBody>(i).title}
              </option>
            ))}
          </select>
        </label>
        {chosen ? (
          <label className={styles.label}>
            Odznak
            <select
              className={styles.select}
              value={badgeId}
              onChange={(e) => {
                setBadgeId(e.target.value);
                setBadgeTitle(challengeBadges.find((b) => b.id === e.target.value)?.title ?? '');
              }}
            >
              {challengeBadges.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <>
            <Field
              label="Kód odznaku"
              value={badgeId}
              onChange={(e) => setBadgeId(e.target.value)}
            />
            <Field
              label="Název odznaku"
              value={badgeTitle}
              onChange={(e) => setBadgeTitle(e.target.value)}
            />
          </>
        )}
      </Card>
      <Card title="Měnící se kód">
        <div className={big ? styles.big : undefined}>
          <ShownCode
            key={`${issuer}|${badgeId}|${chosen?.hash ?? ''}`}
            make={() => make()}
            label="Měnící se kód odznaku"
            testId="organizer-code"
          />
        </div>
        <Button variant="outline" onClick={() => setBig(!big)} aria-pressed={big}>
          {big ? 'Zmenšit' : 'Na celou šířku (plátno)'}
        </Button>
      </Card>
      <Card title="Potvrdit jednomu člověku">
        <p className={styles.meta}>
          Když kód na místě nejde, naskenuj kód kámoše toho člověka. Dostaneš kód jen pro něj, který
          platí dvě minuty.
        </p>
        <CodeInput
          label="Kód kámoše (z Já a ověření → Kámoši)"
          submitLabel="Vydat kód jen pro něj"
          testId="person-code-input"
          busy={action.busy}
          onSubmit={(code) => void action.run(() => forPerson(code))}
        />
        <ErrorLine error={action.error} />
        {person ? (
          <div className={styles.stack} data-testid="person-badge-code">
            <p className={styles.ok}>Kód jen pro: {person.name}</p>
            <ShownCode
              make={async () => person.code}
              refresh={false}
              label="Kód odznaku jen pro jednoho člověka"
              testId="person-code"
            />
          </div>
        ) : null}
      </Card>
    </div>
  );
}
