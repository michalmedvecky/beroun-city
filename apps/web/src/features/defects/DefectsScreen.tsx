import type { BodyOf } from '@beroun/records';
import { BottomSheet, Button, Card, Tag, useToast } from '@beroun/ui';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useIdentity } from '../../identity/useIdentity';
import { recordsClient } from '../../records/client';
import { useRecords } from '../../records/useRecords';
import { formatDateTime } from '../today/dates';
import { useDefectReactions, useDefects, type Defect } from './data';
import { STATE_LABELS, kindLabel, type DefectState } from './kinds';
import { MapView } from './MapView';
import { ReportSheet } from './ReportSheet';
import styles from './DefectsScreen.module.css';

type View = 'map' | 'workplace';
type Filter = 'all' | DefectState;

const TONES: Record<DefectState, 'accent' | 'warn' | 'success'> = {
  reported: 'accent',
  accepted: 'warn',
  resolved: 'success',
};

/** The institution an official acts for: the first one where they are admin or member. */
function useOfficialInstitution(): string | null {
  const { info } = useIdentity();
  return (
    info?.memberships.find((m) => m.role === 'admin' || m.role === 'member')?.institution ?? null
  );
}

/** `/app/zavady`: the public map of defects, reporting and the workplace list. */
export default function DefectsScreen() {
  const { defects, error } = useDefects();
  const institution = useOfficialInstitution();
  const [view, setView] = useState<View>('map');
  const [filter, setFilter] = useState<Filter>('all');
  const [selected, setSelected] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);

  const shown = useMemo(
    () => defects.filter((d) => filter === 'all' || d.state === filter),
    [defects, filter],
  );
  const open = useMemo(
    () =>
      defects
        .filter((d) => d.state !== 'resolved')
        .sort((a, b) => a.reportedAt.localeCompare(b.reportedAt)),
    [defects],
  );
  const current = defects.find((d) => d.hash === selected) ?? null;

  return (
    <div className={styles.stack}>
      <h1 className={styles.title}>Závady</h1>
      <p className={styles.lead}>
        Veřejná mapa toho, co ve městě drhne. Vidí ji každý a stav se mění živě.
      </p>
      <Button variant="accent" block onClick={() => setReporting(true)}>
        Nahlásit závadu
      </Button>

      {institution ? (
        <div className={styles.row} role="group" aria-label="Pohled">
          <Button
            size="sm"
            variant={view === 'map' ? 'primary' : 'outline'}
            aria-pressed={view === 'map'}
            onClick={() => setView('map')}
          >
            Mapa
          </Button>
          <Button
            size="sm"
            variant={view === 'workplace' ? 'primary' : 'outline'}
            aria-pressed={view === 'workplace'}
            onClick={() => setView('workplace')}
          >
            Pracoviště ({open.length})
          </Button>
        </div>
      ) : null}

      {error ? <p className={styles.lead}>{error}</p> : null}

      {view === 'map' ? (
        <>
          <MapView
            label="Mapa závad"
            pins={shown.map((d) => ({
              id: d.hash,
              lat: d.body.location.lat,
              lon: d.body.location.lon,
              state: d.state,
            }))}
            selectedId={selected}
            onSelect={setSelected}
          />
          <div className={styles.row} role="group" aria-label="Stav závad">
            {(['all', 'reported', 'accepted', 'resolved'] as const).map((id) => (
              <Button
                key={id}
                size="sm"
                variant={filter === id ? 'primary' : 'outline'}
                aria-pressed={filter === id}
                onClick={() => setFilter(id)}
              >
                {id === 'all' ? 'Všechny' : STATE_LABELS[id]}
              </Button>
            ))}
          </div>
          <DefectList defects={shown} onOpen={setSelected} selected={selected} />
        </>
      ) : (
        <Workplace defects={open} onOpen={setSelected} />
      )}

      <DefectSheet defect={current} institution={institution} onClose={() => setSelected(null)} />
      <ReportSheet
        open={reporting}
        onClose={() => setReporting(false)}
        onSent={(hash) => {
          setReporting(false);
          setFilter('all');
          setView('map');
          setSelected(hash);
        }}
      />
    </div>
  );
}

function DefectList({
  defects,
  onOpen,
  selected,
}: {
  defects: Defect[];
  onOpen: (hash: string) => void;
  selected: string | null;
}) {
  if (defects.length === 0) {
    return <p className={styles.lead}>Tady zatím nic není. Buď první, kdo něco nahlásí.</p>;
  }
  return (
    <ul className={styles.list} data-testid="defect-list" aria-label="Seznam závad">
      {defects.slice(0, 40).map((d) => (
        <li key={d.hash} data-testid="defect-item" data-state={d.state}>
          <button
            type="button"
            className={`${styles.item} ${d.hash === selected ? styles.itemSelected : ''}`}
            onClick={() => onOpen(d.hash)}
          >
            <span className={styles.itemHead}>
              <strong>{kindLabel(d.body.kind)}</strong>
              <Tag tone={TONES[d.state]}>{STATE_LABELS[d.state]}</Tag>
            </span>
            <span className={styles.itemText}>{d.body.text}</span>
            <span className={styles.meta}>{formatDateTime(Date.parse(d.reportedAt))}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/**
 * The list of the clerk who handles defects. Package 07 builds a queue of cases
 * for the clerk (/app/urad/pracoviste); until it is merged, this is the simple
 * list of unresolved defects. Integration point: show the same list there and
 * open `DefectSheet` for the status form.
 */
function Workplace({ defects, onOpen }: { defects: Defect[]; onOpen: (hash: string) => void }) {
  return (
    <Card title="K vyřízení">
      <p className={styles.lead}>
        Nevyřešené závady od nejstarší. Otevři závadu, převezmi ji nebo ji označ za vyřešenou a
        napiš veřejnou odpověď.
      </p>
      {defects.length === 0 ? (
        <p>Nic nečeká. 🎉</p>
      ) : (
        <ul className={styles.list} data-testid="workplace-list">
          {defects.map((d) => (
            <li key={d.hash} data-state={d.state}>
              <button type="button" className={styles.item} onClick={() => onOpen(d.hash)}>
                <span className={styles.itemHead}>
                  <strong>{kindLabel(d.body.kind)}</strong>
                  <Tag tone={TONES[d.state]}>{STATE_LABELS[d.state]}</Tag>
                </span>
                <span className={styles.itemText}>{d.body.text}</span>
                <span className={styles.meta}>{formatDateTime(Date.parse(d.reportedAt))}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function DefectSheet({
  defect,
  institution,
  onClose,
}: {
  defect: Defect | null;
  institution: string | null;
  onClose: () => void;
}) {
  const { tier, identity } = useIdentity();
  const { create, instance } = useRecords();
  const toast = useToast();
  const reactions = useDefectReactions(defect?.hash ?? null, instance);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);

  const mine = reactions.some((r) => r.record.author === identity);
  const canReact = tier !== 'anonymous';

  async function metoo() {
    if (!defect) return;
    setBusy(true);
    try {
      await create('reaction', { subject: defect.hash, value: 'metoo' });
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'Nepovedlo se.');
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(status: BodyOf<'defectStatus'>['status']) {
    if (!defect || !institution) return;
    setBusy(true);
    try {
      await create(
        'defectStatus',
        { defect: defect.hash, status, ...(reply.trim() ? { text: reply.trim() } : {}) },
        { actingFor: institution },
      );
      setReply('');
      toast.show(status === 'resolved' ? 'Označeno jako vyřešené.' : 'Závada je převzatá.');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'Stav se nepovedlo změnit.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <BottomSheet
      open={defect !== null}
      onClose={onClose}
      title={defect ? kindLabel(defect.body.kind) : 'Závada'}
      testId="defect-sheet"
    >
      {defect ? (
        <div className={styles.stack}>
          <p>
            <Tag tone={TONES[defect.state]} data-testid="defect-state">
              {STATE_LABELS[defect.state]}
            </Tag>{' '}
            <span className={styles.meta}>{formatDateTime(Date.parse(defect.reportedAt))}</span>
          </p>
          <p className={styles.text}>{defect.body.text}</p>
          {defect.body.media?.map((m) => (
            <img
              key={m.hash}
              className={styles.photo}
              src={recordsClient.fileUrl(m.hash)}
              alt={m.alt ?? `Fotka závady: ${defect.body.text.slice(0, 80)}`}
            />
          ))}
          {defect.reply ? (
            <blockquote className={styles.reply} data-testid="defect-reply">
              <strong>Odpověď města:</strong> {defect.reply}
            </blockquote>
          ) : null}
          <p className={styles.meta}>
            Místo: {(defect.body.location.lat / 1e6).toFixed(5)},{' '}
            {(defect.body.location.lon / 1e6).toFixed(5)}
          </p>
          <div className={styles.row}>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void metoo()}
              disabled={busy || mine || !canReact}
              aria-pressed={mine}
            >
              Taky mi to vadí
            </Button>
            <span className={styles.count} data-testid="metoo-count">
              {reactions.length}×
            </span>
          </div>
          {!canReact ? (
            <p className={styles.meta}>
              Přidat se můžeš od stupně návštěvník, viz <Link to="/app/identita">Já a ověření</Link>
              .
            </p>
          ) : null}

          {institution ? (
            <div className={styles.official} data-testid="status-form">
              <label className={styles.label} htmlFor="defect-reply">
                Veřejná odpověď (uvidí ji každý)
              </label>
              <textarea
                id="defect-reply"
                className={styles.textarea}
                rows={3}
                maxLength={1000}
                value={reply}
                onChange={(event) => setReply(event.target.value)}
              />
              <div className={styles.row}>
                <Button
                  size="sm"
                  disabled={busy || defect.state === 'accepted'}
                  onClick={() => void setStatus('accepted')}
                >
                  Převzít
                </Button>
                <Button
                  size="sm"
                  variant="accent"
                  disabled={busy || defect.state === 'resolved'}
                  onClick={() => void setStatus('resolved')}
                >
                  Vyřešeno
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </BottomSheet>
  );
}
