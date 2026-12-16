/** Screens of package 14 inside the app: two cities, who holds the trust, x-ray overview. */
import { Card, listXRayDescriptions, validateXRay, type XRayDescription } from '@beroun/ui';
import { useMemo, useState } from 'react';
import { FederationPanel, TrustPanel } from './panels';
import styles from './presentation.module.css';
import '../../xray/surfaces';

// Every x-ray description lives in a file `xray.ts` next to its feature. Loading
// all of them here makes the overview complete, also for screens not opened yet.
import.meta.glob('../*/xray.ts', { eager: true });

export function FederationScreen() {
  return (
    <>
      <h1 className={styles.title}>Dvě města</h1>
      <p className={styles.muted}>
        Přepni se nahoře do Králova Dvora: jako občan Berouna tam budeš hned návštěvník.
      </p>
      <FederationPanel />
    </>
  );
}

export function TrustScreen() {
  return (
    <>
      <h1 className={styles.title}>Kdo to drží</h1>
      <p className={styles.muted}>
        Platformu provozuje firma, ale klíč má město. Tady je vidět, jak.
      </p>
      <TrustPanel />
    </>
  );
}

function XRayEntry({ description }: { description: XRayDescription }) {
  return (
    <Card as="article" title={description.title}>
      <p className={styles.muted}>
        {description.owner} · {description.id}
      </p>
      <p>{description.summary}</p>
      <h3 className={styles.small}>Skutečné</h3>
      <ul className={styles.list}>
        {description.real.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <h3 className={styles.small}>Naoko</h3>
      <ul className={styles.list}>
        {description.simulated.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <details>
        <summary>Záznam, podpis, kde leží, kdo uvidí</summary>
        <p>{description.records}</p>
        <p>{description.signer}</p>
        <p>{description.storage}</p>
        <p>{description.audience}</p>
      </details>
    </Card>
  );
}

export function XRayOverviewScreen() {
  const all = useMemo(() => listXRayDescriptions(), []);
  const [query, setQuery] = useState('');
  const broken = all.filter(
    (d) => validateXRay(d).length > 0 || d.real.length === 0 || d.simulated.length === 0,
  );
  const fold = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const shown = all.filter((d) =>
    fold(`${d.title} ${d.summary} ${d.real.join(' ')} ${d.simulated.join(' ')}`).includes(
      fold(query.trim()),
    ),
  );
  return (
    <>
      <h1 className={styles.title}>Jak to funguje</h1>
      <p>
        Všech {all.length} popisů rentgenu pohromadě. U každé obrazovky je napsané, co je v demu
        skutečné a co naoko.
      </p>
      <p data-testid="xray-broken" className={broken.length ? styles.warning : styles.muted}>
        {broken.length
          ? `Bez úplného popisu: ${broken.map((d) => d.title).join(', ')}`
          : 'Každý popis má skutečné i naoko.'}
      </p>
      <label className={styles.search}>
        <span>Hledat v popisech</span>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      <div className={styles.stack} data-testid="xray-overview">
        {shown.map((description) => (
          <XRayEntry key={description.id} description={description} />
        ))}
      </div>
    </>
  );
}
