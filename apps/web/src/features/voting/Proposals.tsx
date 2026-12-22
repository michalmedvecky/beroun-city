import { Button, Card, Field, Tag, useToast } from '@beroun/ui';
import { useState } from 'react';
import { useDemoState } from '../../demo/DemoState';
import { useIdentity } from '../../identity/useIdentity';
import { useRecords } from '../../records/useRecords';
import { formatDateTime, type ProposalSummary } from './api';
import { useProposals } from './hooks';
import { DebtTag } from './PollParts';
import { Back } from './PollScreen';
import styles from './voting.module.css';
import { AppHead } from '../../visual/AppHead';

function ProposalCard({
  proposal,
  onChanged,
}: {
  proposal: ProposalSummary;
  onChanged: () => void;
}) {
  const { create } = useRecords();
  const { identity } = useIdentity();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const percent = Math.min(100, Math.round((proposal.signatures / proposal.threshold) * 100));
  const mine = identity === proposal.author;

  async function sign() {
    setBusy(true);
    setError(null);
    try {
      await create(
        'proposalSignature',
        { proposal: proposal.hash },
        { instance: proposal.instance },
      );
      toast.show('Podepsáno. Tvoje podpora je veřejná.');
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Podpis se nepovedl.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title={proposal.title} as="article" data-testid="proposal" data-title={proposal.title}>
      <p>{proposal.text}</p>
      <p className={styles.meta}>Podal(a): {proposal.authorName ?? 'neznámý'}</p>
      <div>
        <div className={styles.barLabel}>
          <span>Podpisů</span>
          <span data-testid="signature-count">
            {proposal.signatures} z {proposal.threshold}
          </span>
        </div>
        <div
          className={styles.barTrack}
          role="progressbar"
          aria-label="Podpisy k prahu"
          aria-valuemin={0}
          aria-valuemax={proposal.threshold}
          aria-valuenow={Math.min(proposal.signatures, proposal.threshold)}
        >
          <div className={styles.barFill} style={{ width: `${percent}%` }} />
        </div>
      </div>
      {proposal.reachedAt ? (
        <div className={styles.row}>
          <Tag tone="accent" data-testid="proposal-reached">
            práh dosažen
          </Tag>
          <DebtTag debt={proposal.debt} commitment={proposal.commitment} />
          <span className={styles.meta}>
            Radnice odpoví do {formatDateTime(proposal.answerBy as string)}.
          </span>
        </div>
      ) : (
        <p className={styles.meta}>
          Od {proposal.threshold} podpisů musí radnice veřejně odpovědět.
        </p>
      )}
      {proposal.commitment ? (
        <p data-testid="proposal-commitment">
          <strong>Odpověď:</strong> {proposal.commitment.text}
        </p>
      ) : null}
      {error ? (
        <p className={styles.error} role="alert" data-testid="error">
          {error}
        </p>
      ) : null}
      {proposal.signedByMe ? (
        <Tag tone="success">Podepsal(a) jsi</Tag>
      ) : mine ? (
        <p className={styles.meta}>Tohle je tvůj návrh.</p>
      ) : (
        <Button
          variant="accent"
          onClick={() => void sign()}
          disabled={busy}
          data-testid="sign-proposal"
        >
          Podpořit podpisem
        </Button>
      )}
    </Card>
  );
}

function NewProposal({ onCreated }: { onCreated: () => void }) {
  const { create, instance } = useRecords();
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await create('proposal', { title: title.trim(), text: text.trim() }, { instance });
      setTitle('');
      setText('');
      toast.show('Návrh je podaný. Teď ho můžou podpořit ostatní.');
      onCreated();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Podání se nepovedlo.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Podej návrh">
      <form
        className={styles.stack}
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <Field
          label="Název"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={200}
        />
        <label className={styles.formLabel}>
          Co navrhuješ a proč
          <textarea
            className={styles.textarea}
            rows={4}
            value={text}
            maxLength={5000}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        {error ? (
          <p className={styles.error} role="alert" data-testid="error">
            {error}
          </p>
        ) : null}
        <Button
          type="submit"
          variant="accent"
          disabled={busy || !title.trim() || !text.trim()}
          data-testid="proposal-submit"
        >
          Podat návrh
        </Button>
        <p className={styles.meta}>
          Podat návrh smí ověřený člověk (od stupně návštěvník). Návrh i podpisy jsou veřejné.
        </p>
      </form>
    </Card>
  );
}

export default function Proposals() {
  const { instance } = useDemoState();
  const { data, error, reload } = useProposals(instance);
  return (
    <div className={styles.stack}>
      <Back />
      <AppHead
        motif="square"
        lead={
          <>
            Podáš návrh, ostatní ho podpoří podpisem. Od {data?.threshold ?? 200} podpisů musí
            radnice do stanovené lhůty veřejně odpovědět.
          </>
        }
      >
        Návrhy občanů
      </AppHead>
      {error ? <p className={styles.error}>{error}</p> : null}
      <NewProposal onCreated={reload} />
      {data?.proposals.map((proposal) => (
        <ProposalCard key={proposal.hash} proposal={proposal} onChanged={reload} />
      ))}
      {data && data.proposals.length === 0 ? (
        <p className={styles.meta}>Zatím žádný návrh.</p>
      ) : null}
    </div>
  );
}
