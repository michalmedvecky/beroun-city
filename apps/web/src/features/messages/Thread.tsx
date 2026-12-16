import { BottomSheet, Button, Tag } from '@beroun/ui';
import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useIdentity } from '../../identity/useIdentity';
import {
  loadMedvedDid,
  participantsOf,
  useAuthorLabel,
  useEnvelopes,
  useMessagesConfig,
  usePeople,
} from './data';
import { lifetimeWords, safeHref } from './payload';
import { ThreadView } from './ThreadView';
import { readConversationParams, useMessaging } from './useMessaging';
import styles from './messages.module.css';

export const ANONYMOUS_BLOCK =
  'Psát můžeš od stupně návštěvník. Teď jsi anonymní, ověř se v části Já a ověření.';

/** One conversation: two people or a group, with the box to write and the place to invite Medvěd. */
export default function Thread() {
  const { id = '' } = useParams();
  const [search] = useSearchParams();
  const identity = useIdentity();
  const config = useMessagesConfig();
  const { send } = useMessaging();
  const { messages, loaded, error } = useEnvelopes({ conversation: id });
  const [sheet, setSheet] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const given = useMemo(() => readConversationParams(id, search), [id, search]);
  const others = useMemo(
    () => [...new Set([...given.others, ...participantsOf(messages, identity.identity)])],
    [given.others, messages, identity.identity],
  );
  const invited = messages.some(
    (m) => m.payload.t === 'system' && m.payload.kind === 'medved-invited',
  );
  const [medvedDid, setMedvedDid] = useState<string | null>(null);
  const known = messages.find((m) => m.payload.t !== 'system')?.payload;
  const about = (known && known.t !== 'system' ? known.about : undefined) ?? given.about;
  const groupTitle =
    (known && known.t !== 'system' ? known.groupTitle : undefined) ?? given.groupTitle;

  const name = usePeople(others);
  const labelOf = useAuthorLabel(messages, others);
  const title = groupTitle ?? (others.map(name).join(', ') || 'Konverzace');
  const ref = {
    id,
    others,
    about,
    groupTitle,
    medved: invited ? (medvedDid ?? undefined) : undefined,
  };
  const hasAbout = messages.some((m) => m.payload.t !== 'system' && !!m.payload.about);

  async function sendText(text: string) {
    let medved = ref.medved;
    if (invited && !medved) {
      medved = (await loadMedvedDid()) ?? undefined;
      if (medved) setMedvedDid(medved);
    }
    await send(
      { ...ref, medved },
      {
        v: 1,
        t: 'text',
        text,
        ...(about && !hasAbout ? { about } : {}),
        ...(groupTitle && messages.length === 0 ? { groupTitle } : {}),
      },
    );
  }

  async function inviteMedved() {
    try {
      const did = await loadMedvedDid();
      setMedvedDid(did);
      await send(
        { ...ref, medved: did ?? undefined },
        {
          v: 1,
          t: 'system',
          kind: 'medved-invited',
          text: '🐻 Medvěd byl pozván do konverzace. Všichni tady to vidí.',
        },
      );
      setSheet(false);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'Medvěda se nepovedlo pozvat.');
    }
  }

  const aboutLink = about ? safeHref(about.href) : null;

  return (
    <div className={styles.stack}>
      <Link to="/app/zpravy" className={styles.back}>
        ← Zprávy
      </Link>
      <h1 className={styles.title} data-testid="thread-title">
        {title}
      </h1>
      <div className={styles.row}>
        <Tag tone="warn">nešifrováno (demo)</Tag>
        <Tag>mizí po {lifetimeWords(config.expirySeconds)}</Tag>
        {invited ? <Tag tone="accent">🐻 Medvěd je tady</Tag> : null}
      </div>
      {about ? (
        <p className={styles.meta} data-testid="thread-about">
          K věci: {aboutLink ? <Link to={aboutLink}>{about.title}</Link> : about.title}
        </p>
      ) : null}
      {error ? <p className={styles.error}>{error}</p> : null}
      <ThreadView
        messages={messages}
        loaded={loaded}
        me={identity.identity}
        labelOf={labelOf}
        onSend={sendText}
        blocked={identity.tier === 'anonymous' ? ANONYMOUS_BLOCK : null}
        note={`Zprávy mizí po ${lifetimeWords(config.expirySeconds)}. V demu je server nešifruje, viz rentgen.`}
        extra={
          <div className={styles.row}>
            {invited ? (
              <span className={styles.meta} data-testid="medved-note">
                Medvěd odpoví, když ho oslovíš: napiš „Medvěde, …“. Čte jen zprávy, které jdou i
                jemu.
              </span>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSheet(true)}
                disabled={identity.tier === 'anonymous' || others.length === 0}
                data-testid="invite-medved"
              >
                🐻 Pozvat Medvěda
              </Button>
            )}
          </div>
        }
      />
      {problem ? (
        <p className={styles.error} role="alert">
          {problem}
        </p>
      ) : null}
      <BottomSheet open={sheet} onClose={() => setSheet(false)} title="Pozvat Medvěda">
        <p>
          Medvěd je asistent města. Když ho pozveš, uvidí to všichni v konverzaci a bude mezi členy.
          Nic nedělá potají.
        </p>
        <p>
          Odpoví na zprávu, která začíná „Medvěde, …“, jen z veřejných podkladů a se zdrojem. Do AI
          pošle jen tu jednu otázku, ne jména ani zbytek konverzace. Zprávy z doby před pozváním
          nečte.
        </p>
        <Button
          block
          variant="accent"
          onClick={() => void inviteMedved()}
          data-testid="medved-confirm"
        >
          Pozvat
        </Button>
      </BottomSheet>
    </div>
  );
}
