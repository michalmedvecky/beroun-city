import { Button, Card, Field, Tag, useToast } from '@beroun/ui';
import { loadDeviceKey, toClientIdentity } from '@beroun/records/client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ALL_ROLES, OWN_ROLE } from '../../demo/roles';
import { identityCall, type RecoveryView } from '../../identity/api';
import { CODE_KINDS, makeCode, type InstanceCodeData } from '../../identity/codes';
import { characterIdentity } from '../../identity/data';
import { PENDING_SLOT, identityStore, resetSlot, slotOf } from '../../identity/store';
import { useIdentity } from '../../identity/useIdentity';
import {
  TierTag,
  Back,
  ErrorLine,
  ShownCode,
  useAction,
  useCountdown,
  formatSeconds,
} from './components';
import { FakeBank } from './FakeBank';
import styles from './identity.module.css';

type Method = 'bank' | 'office' | 'parent' | 'friends';

const METHODS: { id: Method; title: string; note: string }[] = [
  {
    id: 'bank',
    title: 'Přes banku nebo státní identitu',
    note: 'Banka tě pozná, hotovo hned (naoko).',
  },
  { id: 'office', title: 'Na úřadě', note: 'Úředník na přepážce potvrdí tvůj kód.' },
  { id: 'parent', title: 'Přes rodiče', note: 'Jen dětský účet: rodič potvrdí tvůj kód.' },
  {
    id: 'friends',
    title: 'Přes tři kámoše',
    note: 'Tři kámoši potvrdí, pak se čeká (jde přeskočit).',
  },
];

interface Candidate {
  identity: string;
  nickname: string | null;
  tier: string;
}

export default function Recovery() {
  const identity = useIdentity();
  const toast = useToast();
  const action = useAction();
  const [nickname, setNickname] = useState('');
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [target, setTarget] = useState<Candidate | null>(null);
  const [method, setMethod] = useState<Method>('friends');
  const [code, setCode] = useState<string | null>(null);
  const [view, setView] = useState<RecoveryView | null>(null);
  const [finished, setFinished] = useState(false);
  const finishing = useRef(false);
  const waitLeft = useCountdown(view?.waitUntil ?? null);

  const finish = useCallback(
    async (skipWait = false) => {
      if (!code || !target || finishing.current) return;
      finishing.current = true;
      try {
        await identityCall(null, 'POST', '/recovery/finish', { code, skipWait });
        await identityStore.adoptPending(target.identity);
        setFinished(true);
        toast.show('Identita je obnovená na tomhle zařízení.');
      } finally {
        finishing.current = false;
      }
    },
    [code, target, toast],
  );

  // Follow the request until it is ready; then finish it.
  useEffect(() => {
    if (!code || finished) return;
    let active = true;
    const poll = async () => {
      try {
        const next = await identityCall<RecoveryView>(null, 'POST', '/recovery/status', { code });
        if (!active) return;
        setView(next);
        if (next.status === 'ready' && method !== 'bank') await finish();
      } catch {
        // The next round tries again.
      }
    };
    void poll();
    const timer = setInterval(() => void poll(), 2000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [code, finished, method, finish]);

  async function search() {
    const res = await fetch(`/api/identity/lookup?nickname=${encodeURIComponent(nickname)}`, {
      credentials: 'same-origin',
    });
    const json = (await res.json()) as { identities?: Candidate[]; message?: string };
    if (!res.ok) throw new Error(json.message ?? 'Hledání se nepovedlo.');
    setCandidates(json.identities ?? []);
    if (!json.identities?.length) throw new Error('Takovou přezdívku nikdo nemá.');
  }

  async function start() {
    if (!target) return;
    const stored = await resetSlot(PENDING_SLOT);
    const who = await toClientIdentity(stored);
    const made = await makeCode<InstanceCodeData & { label?: string }>(
      CODE_KINDS.recovery,
      {
        identity: target.identity,
        nickname: target.nickname ?? undefined,
        instance: identity.instance,
        label: 'obnovené zařízení',
      },
      who.signer,
    );
    const started = await identityCall<RecoveryView>(null, 'POST', '/recovery', {
      code: made,
      method,
    });
    setCode(made);
    setView(started);
  }

  async function simulateHelper(role: string) {
    const helper = await characterIdentity(role);
    await identityCall(helper, 'POST', '/recovery/confirm', { code });
  }

  async function simulateFriends() {
    if (!target) return;
    const res = await fetch(`/api/identity/friends/${encodeURIComponent(target.identity)}`, {
      credentials: 'same-origin',
    });
    const friends = ((await res.json()) as { friends: { identity: string }[] }).friends.map(
      (f) => f.identity,
    );
    let confirmed = 0;
    for (const role of ALL_ROLES) {
      if (role.id === OWN_ROLE.id) continue;
      const stored = await loadDeviceKey(slotOf(role.id));
      if (!stored || !friends.includes(stored.identity)) continue;
      await simulateHelper(role.id);
      confirmed++;
    }
    if (!confirmed) {
      throw new Error(
        'Žádná postava z tohohle prohlížeče není kámoš téhle identity. Přidej je v Kámoších přes „Simulovat sken“.',
      );
    }
  }

  if (finished) {
    return (
      <div className={styles.stack}>
        <Back />
        <Card title="Hotovo">
          <p className={styles.ok} data-testid="recovery-done">
            Identita je zpátky. Starý klíč neplatí od okamžiku obnovy, starší záznamy zůstaly.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className={styles.stack}>
      <Back />
      <h1 className={styles.title}>Ztratil jsem mobil</h1>
      <p className={styles.lead}>
        Zamknout klíč jde okamžitě odkudkoli (Zařízení a klíče). Na novém zařízení pak identitu
        obnovíš. Po obnově přestanou platit staré klíče, druhé zařízení si pak připojíš znovu.
      </p>

      {!code ? (
        <>
          <Card title="1. Kdo jsi?">
            <p className={styles.meta}>
              Banka by tě našla podle nevratného otisku, demo se ptá na přezdívku.
            </p>
            <Field
              label="Přezdívka"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              data-testid="recovery-nickname"
            />
            <Button
              variant="outline"
              disabled={action.busy || nickname.trim().length < 2}
              onClick={() => void action.run(search)}
            >
              Najít
            </Button>
            <ul className={styles.list} data-testid="recovery-candidates">
              {candidates.map((c) => (
                <li key={c.identity}>
                  <button
                    type="button"
                    className={styles.choice}
                    aria-pressed={target?.identity === c.identity}
                    onClick={() => setTarget(c)}
                  >
                    <span className={styles.itemText}>
                      <strong>{c.nickname ?? 'bez přezdívky'}</strong>
                      <span className={styles.mono}>{c.identity}</span>
                    </span>
                    <TierTag tier={c.tier as never} />
                  </button>
                </li>
              ))}
            </ul>
          </Card>
          <Card title="2. Jak to potvrdíš?">
            <ul className={styles.list}>
              {METHODS.map((m) => (
                <li key={m.id}>
                  <label className={styles.choice}>
                    <input
                      type="radio"
                      name="method"
                      checked={method === m.id}
                      onChange={() => setMethod(m.id)}
                    />
                    <span className={styles.itemText}>
                      <strong>{m.title}</strong>
                      <span className={styles.meta}>{m.note}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <ErrorLine error={action.error} />
            <Button
              variant="accent"
              block
              disabled={action.busy || !target}
              onClick={() => void action.run(start)}
              data-testid="recovery-start"
            >
              Začít obnovu
            </Button>
          </Card>
        </>
      ) : (
        <Card title={`3. Potvrzení: ${METHODS.find((m) => m.id === method)?.title ?? ''}`}>
          {view?.status === 'stopped' ? (
            <p className={styles.error} role="alert">
              Obnovu zastavilo původní zařízení. Jestli to nejsi ty, je to tak dobře.
            </p>
          ) : null}

          {method === 'bank' ? (
            <FakeBank
              purpose="poznat tě při obnově identity"
              busy={action.busy}
              onApproved={() => void action.run(() => finish())}
            />
          ) : (
            <>
              <p className={styles.meta}>
                {method === 'office' ? 'Ukaž kód na přepážce.' : null}
                {method === 'parent' ? 'Ukaž kód rodiči.' : null}
                {method === 'friends'
                  ? 'Ukaž kód třem kámošům, ať ho každý potvrdí ve svém Potvrdit někoho.'
                  : null}
              </p>
              <ShownCode
                make={async () => code}
                label="Kód obnovy"
                testId="recovery-code"
                refresh={false}
              />
              <p className={styles.meta} role="status" data-testid="recovery-status">
                {view?.method === 'friends'
                  ? `Potvrdili ${view.attestations} z ${view.needed}.`
                  : 'Čekám na potvrzení.'}{' '}
                {view?.status === 'waiting_period' ? (
                  <>
                    Čekací lhůta: <span className={styles.timer}>{formatSeconds(waitLeft)}</span>.{' '}
                    <Tag tone="warn">v ostrém provozu 48 hodin</Tag>
                  </>
                ) : null}
              </p>
              {view?.status === 'waiting_period' && view.canSkipWait ? (
                <Button
                  variant="accent"
                  onClick={() => void action.run(() => finish(true))}
                  data-testid="recovery-skip"
                >
                  Přeskočit čekání (jen v demu)
                </Button>
              ) : null}
              <h3>Pro předvedení na jednom zařízení</h3>
              {method === 'office' ? (
                <Button
                  disabled={action.busy}
                  onClick={() => void action.run(() => simulateHelper('clerk'))}
                >
                  Potvrdit jako úřednice
                </Button>
              ) : null}
              {method === 'parent' ? (
                <Button
                  disabled={action.busy}
                  onClick={() => void action.run(() => simulateHelper('parent'))}
                >
                  Potvrdit jako rodič
                </Button>
              ) : null}
              {method === 'friends' ? (
                <Button
                  disabled={action.busy}
                  onClick={() => void action.run(simulateFriends)}
                  data-testid="recovery-sim-friends"
                >
                  Potvrdit jako kámoši z postav
                </Button>
              ) : null}
            </>
          )}
          <ErrorLine error={action.error} />
        </Card>
      )}
    </div>
  );
}
