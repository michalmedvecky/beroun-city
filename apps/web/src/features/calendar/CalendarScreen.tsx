import { Route, Routes } from 'react-router';
import { WithXRay } from '../clubs/shared';
import Detail from './Detail';
import List from './List';
import NewEvent from './NewEvent';
import { detailXRay, listXRay, newXRay } from './xray';

/** `/app/kalendar`: one calendar of the town, clubs, museum and friends. */
export default function CalendarScreen() {
  return (
    <Routes>
      <Route
        index
        element={
          <WithXRay description={listXRay}>
            <List />
          </WithXRay>
        }
      />
      <Route
        path="nova"
        element={
          <WithXRay description={newXRay}>
            <NewEvent />
          </WithXRay>
        }
      />
      <Route
        path="akce/:hash"
        element={
          <WithXRay description={detailXRay}>
            <Detail />
          </WithXRay>
        }
      />
    </Routes>
  );
}
