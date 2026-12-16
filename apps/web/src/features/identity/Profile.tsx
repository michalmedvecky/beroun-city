import { RecordTypes } from '@beroun/records';
import { Button, Card, Field, Switch, useToast } from '@beroun/ui';
import { useEffect, useState } from 'react';
import { useIdentity } from '../../identity/useIdentity';
import { recordsClient } from '../../records/client';
import { useRecords } from '../../records/useRecords';
import { Back, ErrorLine, TierTag, useAction } from './components';
import styles from './identity.module.css';

export default function Profile() {
  const identity = useIdentity();
  const { create } = useRecords();
  const toast = useToast();
  const action = useAction();
  const [nickname, setNickname] = useState('');
  const [realName, setRealName] = useState('');
  const [showRealName, setShowRealName] = useState(false);

  useEffect(() => {
    if (!identity.identity) return;
    void recordsClient
      .query({ type: RecordTypes.identity.type, author: identity.identity, limit: 1 })
      .then((page) => {
        const body = page.items[0]?.record.body as
          { nickname: string; realName?: string; showRealName?: boolean } | undefined;
        if (!body) return;
        setNickname(body.nickname);
        setRealName(body.realName ?? '');
        setShowRealName(body.showRealName ?? false);
      })
      .catch(() => undefined);
  }, [identity.identity]);

  return (
    <div className={styles.stack}>
      <Back />
      <h1 className={styles.title}>Profil</h1>
      <Card title="Co o sobě řekneš">
        <p className={styles.meta}>
          Veřejně je vidět jen přezdívka a stupeň <TierTag tier={identity.tier} />. Skutečné jméno
          je dobrovolné a ukáže se jen s tvým svolením.
        </p>
        <Field
          label="Přezdívka"
          value={nickname}
          maxLength={40}
          onChange={(e) => setNickname(e.target.value)}
        />
        <Field
          label="Skutečné jméno (nepovinné)"
          value={realName}
          maxLength={100}
          onChange={(e) => setRealName(e.target.value)}
          hint="Napiš si ho jen, když chceš. Do dema nepiš skutečné údaje."
        />
        <Switch
          label="Ukázat skutečné jméno ostatním"
          checked={showRealName}
          onChange={setShowRealName}
        />
        <ErrorLine error={action.error} />
        <Button
          variant="accent"
          block
          disabled={action.busy || !nickname.trim()}
          onClick={() =>
            void action.run(async () => {
              await create(
                'identity',
                {
                  nickname: nickname.trim(),
                  ...(realName.trim() ? { realName: realName.trim() } : {}),
                  showRealName: showRealName && !!realName.trim(),
                },
                { instance: 'beroun' },
              );
              await identity.refresh();
              toast.show('Profil je uložený. Otevři rentgen a podívej se na záznam.');
            })
          }
        >
          Uložit profil
        </Button>
      </Card>
    </div>
  );
}
