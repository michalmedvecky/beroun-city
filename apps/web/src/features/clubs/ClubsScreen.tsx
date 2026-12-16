import { Route, Routes } from 'react-router';
import { WithXRay } from './shared';
import ClubList from './ClubList';
import ClubPage from './ClubPage';
import { clubPageXRay, clubsListXRay } from './xray';

/** `/app/spolky`: clubs, their space, trainings, courses and camps. */
export default function ClubsScreen() {
  return (
    <Routes>
      <Route
        index
        element={
          <WithXRay description={clubsListXRay}>
            <ClubList />
          </WithXRay>
        }
      />
      <Route
        path=":id"
        element={
          <WithXRay description={clubPageXRay}>
            <ClubPage />
          </WithXRay>
        }
      />
    </Routes>
  );
}
