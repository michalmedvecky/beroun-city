import { Route, Routes } from 'react-router';
import { Tabs, WithXRay } from '../clubs/shared';
import Challenges from './Challenges';
import Collection from './Collection';
import Hours from './Hours';
import Organizer from './Organizer';
import Scan from './Scan';
import { challengesXRay, collectionXRay, hoursXRay, organizerXRay, scanXRay } from './xray';
import styles from '../clubs/community.module.css';

/** `/app/odznaky`: collection, scanning, challenges, organizer, Berounské hodiny. */
export default function BadgesScreen() {
  return (
    <div className={styles.stack}>
      <h1 className={styles.title}>Odznaky a výzvy</h1>
      <Tabs
        items={[
          { to: '/app/odznaky', label: 'Moje', end: true },
          { to: '/app/odznaky/skenovat', label: 'Skenovat' },
          { to: '/app/odznaky/vyzvy', label: 'Výzvy' },
          { to: '/app/odznaky/hodiny', label: 'Hodiny' },
          { to: '/app/odznaky/poradatel', label: 'Pořadatel' },
        ]}
      />
      <Routes>
        <Route
          index
          element={
            <WithXRay description={collectionXRay}>
              <Collection />
            </WithXRay>
          }
        />
        <Route
          path="skenovat"
          element={
            <WithXRay description={scanXRay}>
              <Scan />
            </WithXRay>
          }
        />
        <Route
          path="vyzvy"
          element={
            <WithXRay description={challengesXRay}>
              <Challenges />
            </WithXRay>
          }
        />
        <Route
          path="hodiny"
          element={
            <WithXRay description={hoursXRay}>
              <Hours />
            </WithXRay>
          }
        />
        <Route
          path="poradatel"
          element={
            <WithXRay description={organizerXRay}>
              <Organizer />
            </WithXRay>
          }
        />
      </Routes>
    </div>
  );
}
