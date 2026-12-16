import { BottomSheet } from '../components/BottomSheet';
import { Tag } from '../components/Tag';
import styles from './XRayPanel.module.css';
import { useXRayInternal } from './XRayContext';
import type { XRayRecordReport } from './types';

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Flattens nested objects into dotted keys, so people read `body.text`, not JSON. */
export function flattenRecord(value: unknown, prefix = '', depth = 0): Array<[string, unknown]> {
  if (!isPlainObject(value) || depth > 3) return [[prefix || 'hodnota', value]];
  const entries = Object.entries(value);
  if (entries.length === 0) return [[prefix || 'hodnota', value]];
  return entries.flatMap(([key, inner]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return isPlainObject(inner) ? flattenRecord(inner, path, depth + 1) : [[path, inner]];
  });
}

function ReadableRecord({ report }: { report: XRayRecordReport }) {
  return (
    <dl className={styles.fields}>
      {flattenRecord(report.record).map(([key, value]) => (
        <div key={key} className={styles.pair}>
          <dt>{key}</dt>
          <dd>{formatValue(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The x-ray sheet. Answers the four questions from AGENTS.md. */
export function XRayPanel() {
  const { current, reports, isOpen, close } = useXRayInternal();
  const report = reports[current.id];

  return (
    <BottomSheet
      open={isOpen}
      onClose={close}
      title={<>Rentgen: {current.title}</>}
      closeLabel="Zavřít rentgen"
      testId="xray-panel"
    >
      <p className={styles.summary}>{current.summary}</p>

      <section className={styles.section} aria-labelledby="xray-record">
        <h3 id="xray-record">
          <span className={styles.number} aria-hidden="true">
            1
          </span>
          Jaký záznam vzniká nebo se čte
        </h3>
        <p>{current.records}</p>
        {report ? (
          <>
            <p>
              <Tag tone="accent">{report.action === 'created' ? 'Vytvořeno' : 'Přečteno'}</Tag>{' '}
              <code>{report.type}</code>{' '}
              <span className={styles.muted}>
                {new Date(report.at).toLocaleTimeString('cs-CZ')}
              </span>
            </p>
            <ReadableRecord report={report} />
            <details className={styles.raw}>
              <summary>Surová data</summary>
              <pre data-testid="xray-raw">{JSON.stringify(report.record, null, 2)}</pre>
            </details>
          </>
        ) : (
          <p className={styles.muted}>Zatím tu nic nevzniklo. Udělej akci a podívej se znovu.</p>
        )}
      </section>

      <section className={styles.section} aria-labelledby="xray-signer">
        <h3 id="xray-signer">
          <span className={styles.number} aria-hidden="true">
            2
          </span>
          Kdo ho podepsal
        </h3>
        <p>{report?.signedBy ?? current.signer}</p>
      </section>

      <section className={styles.section} aria-labelledby="xray-storage">
        <h3 id="xray-storage">
          <span className={styles.number} aria-hidden="true">
            3
          </span>
          Kde by ležel a kdo ho uvidí
        </h3>
        <p>{current.storage}</p>
        <p>{current.audience}</p>
      </section>

      <section className={styles.section} aria-labelledby="xray-honest">
        <h3 id="xray-honest">
          <span className={styles.number} aria-hidden="true">
            4
          </span>
          Co je v demu skutečné a co naoko
        </h3>
        <div className={styles.split}>
          <div>
            <h4>Skutečné</h4>
            {current.real.length > 0 ? (
              <ul className={styles.list}>
                {current.real.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            ) : (
              <p className={styles.muted}>Nic, všechno tady je naoko.</p>
            )}
          </div>
          <div>
            <h4>Naoko</h4>
            {current.simulated.length > 0 ? (
              <ul className={styles.list}>
                {current.simulated.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            ) : (
              <p className={styles.muted}>Nic, všechno tady je skutečné.</p>
            )}
          </div>
        </div>
      </section>

      <p className={styles.owner}>Popis dodal balík {current.owner}.</p>
    </BottomSheet>
  );
}
