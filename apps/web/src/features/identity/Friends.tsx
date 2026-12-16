import { Button, Card, useToast } from '@beroun/ui';
import { RecordsClient } from '@beroun/records/client';
import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { ALL_ROLES, OWN_ROLE } from '../../demo/roles';
import { CODE_KINDS, checkPersonCode, makeCode, type PersonCodeData } from '../../identity/codes';
import { characterIdentity, nameOf, useFriendship, useNicknames } from '../../identity/data';
import { identityStore } from '../../identity/store';
import { useIdentity } from '../../identity/useIdentity';
import { useRecords } from '../../records/useRecords';
import { Back, CodeInput, ErrorLine, ShownCode, useAction } from './components';
import styles from './identity.module.css';

export default function Friends() {
  const identity = useIdentity();
  const { create, instance } = useRecords();
  const toast = useToast();
  const action = useAction();
  const friendship = useFriendship(identity.identity);
  const names = useNicknames([
    ...friendship.friends,
    ...friendship.incoming,
    ...friendship.outgoing,
  ]);
  const [sim, setSim] = useState('senior');
  const me = identity.identity;
  const isChild = !!identity.credentials[identity.instance]?.guardian;

  const ownCode = useCallback(async () => {
    const who = await identityStore.current();
    return makeCode<PersonCodeData>(
      CODE_KINDS.friend,
      { identity: who.identity, nickname: identity.nickname ?? undefined },
      who.signer,
    );
  }, [identity.nickname]);

  const addFromCode = useCallback(
    async (code: string) => {
      const checked = await checkPersonCode<PersonCodeData>(code, CODE_KINDS.friend);
      if (checked.data.identity === me)
        throw new Error('To je tvůj vlastní kód. Naskenuj kód kámoše.');
      await create('friendship', { friend: checked.data.identity, code });
      friendship.reload();
      toast.show(
        `Přidáno: ${checked.data.nickname ?? 'kámoš'}. Kámošství platí, až ho potvrdí i on(a).`,
      );
      return checked.data;
    },
    [create, friendship, me, toast],
  );

  async function accept(friend: string) {
    const who = await identityStore.current();
    await create('friendship', {
      friend,
      code: await makeCode<PersonCodeData>(
        CODE_KINDS.friend,
        { identity: who.identity },
        who.signer,
      ),
    });
    friendship.reload();
    toast.show('Kámošství potvrzeno.');
  }

  /** The character scans my code or shows its own: the whole path on one device. */
  async function simulateScan(roleId: string) {
    const persona = await characterIdentity(roleId);
    const role = ALL_ROLES.find((r) => r.id === roleId);
    const code = await makeCode<PersonCodeData>(
      CODE_KINDS.friend,
      { identity: persona.identity, nickname: role?.nickname },
      persona.signer,
    );
    await addFromCode(code);
    // The other side confirms with its own record, as a second phone would.
    const theirs = new RecordsClient({ identity: async () => persona });
    await theirs.create(
      'friendship',
      {
        friend: me as string,
        code: await makeCode<PersonCodeData>(
          CODE_KINDS.friend,
          { identity: persona.identity },
          persona.signer,
        ),
      },
      { instance },
    );
    friendship.reload();
  }

  async function forged(kind: 'forged' | 'expired') {
    const persona = await characterIdentity(sim);
    const mine = await identityStore.current();
    const code =
      kind === 'forged'
        ? // Somebody makes a code in the name of a stranger, signed with their own key.
          await makeCode<PersonCodeData>(
            CODE_KINDS.friend,
            { identity: persona.identity },
            mine.signer,
          )
        : await makeCode<PersonCodeData>(
            CODE_KINDS.friend,
            { identity: persona.identity },
            persona.signer,
            { now: new Date(Date.now() - 10 * 60_000) },
          );
    await addFromCode(code);
  }

  const personas = ALL_ROLES.filter(
    (role) => role.id !== OWN_ROLE.id && role.id !== identity.roleId,
  );

  return (
    <div className={styles.stack}>
      <Back />
      <h1 className={styles.title}>Kámoši</h1>
      <p className={styles.lead}>
        Kámoše přidáš jen naživo: jeden ukáže kód, druhý ho naskenuje. Kód je podepsaný a platí dvě
        minuty.
      </p>
      {identity.tier === 'anonymous' ? (
        <p className={styles.notice} role="status">
          Jako anonymní identita kámoše přidat nemůžeš.{' '}
          <Link to="/app/identita/overeni">Ověř se</Link>, ať ti to server dovolí.
        </p>
      ) : null}
      {isChild ? (
        <p className={styles.meta}>
          Máš dětský účet: kámoši se ti počítají, až je schválí rodič (Dítě a rodič).
        </p>
      ) : null}

      <Card title="Můj kód">
        <p className={styles.meta}>Ukaž ho kámošovi, ať ho naskenuje.</p>
        {me ? (
          <ShownCode make={ownCode} label="Kód kámoše" testId="friend-code" />
        ) : (
          <p>Chvilku…</p>
        )}
      </Card>

      <Card title="Přidat kámoše">
        <CodeInput
          label="Kód kámoše (text)"
          submitLabel="Přidat kámoše"
          busy={action.busy}
          testId="friend-code-input"
          onSubmit={(code) => void action.run(() => addFromCode(code))}
        />
        <ErrorLine error={action.error} />
      </Card>

      {friendship.incoming.length > 0 ? (
        <Card title="Čeká na tebe">
          <ul className={styles.list} data-testid="friends-incoming">
            {friendship.incoming.map((id) => (
              <li key={id} className={styles.item}>
                <span className={styles.itemText}>
                  <strong>{nameOf(names, id)}</strong>
                  <span className={styles.meta}>naskenoval(a) tvůj kód</span>
                </span>
                <Button
                  size="sm"
                  variant="accent"
                  onClick={() => void action.run(() => accept(id))}
                >
                  Potvrdit
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Card title={`Moji kámoši (${friendship.friends.length})`}>
        {friendship.friends.length === 0 ? (
          <p className={styles.meta}>Zatím nikdo.</p>
        ) : (
          <ul className={styles.list} data-testid="friends-list">
            {friendship.friends.map((id) => (
              <li key={id} className={styles.item}>
                <strong>{nameOf(names, id)}</strong>
                <Link to={`/app/zpravy/k/${encodeURIComponent(id)}`} data-testid="friend-write">
                  Napsat zprávu
                </Link>
              </li>
            ))}
          </ul>
        )}
        {friendship.outgoing.length > 0 ? (
          <p className={styles.meta} data-testid="friends-outgoing">
            Čeká na potvrzení druhého:{' '}
            {friendship.outgoing.map((id) => nameOf(names, id)).join(', ')}
          </p>
        ) : null}
      </Card>

      <Card title="Pro předvedení na jednom zařízení">
        <p className={styles.meta}>
          Místo druhého telefonu naskenuje tvůj kód postava z tohohle prohlížeče. Postava má svůj
          vlastní klíč, takže kód i zápis jsou skutečné.
        </p>
        <label className={styles.label}>
          Kdo skenuje
          <select
            className={styles.select}
            value={sim}
            onChange={(e) => setSim(e.target.value)}
            data-testid="sim-persona"
          >
            {personas.map((role) => (
              <option key={role.id} value={role.id}>
                {role.nickname ?? role.label}
              </option>
            ))}
          </select>
        </label>
        <div className={styles.row}>
          <Button
            variant="accent"
            disabled={action.busy}
            onClick={() => void action.run(() => simulateScan(sim))}
            data-testid="sim-scan"
          >
            Simulovat sken
          </Button>
          <Button
            variant="outline"
            disabled={action.busy}
            onClick={() => void action.run(() => forged('forged'))}
            data-testid="sim-forged"
          >
            Zkusit podvržený kód
          </Button>
          <Button
            variant="outline"
            disabled={action.busy}
            onClick={() => void action.run(() => forged('expired'))}
            data-testid="sim-expired"
          >
            Zkusit prošlý kód
          </Button>
        </div>
      </Card>
    </div>
  );
}
