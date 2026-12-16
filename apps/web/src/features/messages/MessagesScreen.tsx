import { Route, Routes } from 'react-router';
import { MessageList, NewMessage, OpenWith } from './MessageList';
import Thread from './Thread';
import { WithXRay } from './WithXRay';
import { listXRay, newXRay, threadXRay } from './xray';

/** `/app/zpravy`: private messages between people of the demo. */
export default function MessagesScreen() {
  return (
    <Routes>
      <Route
        index
        element={
          <WithXRay description={listXRay}>
            <MessageList />
          </WithXRay>
        }
      />
      <Route
        path="nova"
        element={
          <WithXRay description={newXRay}>
            <NewMessage />
          </WithXRay>
        }
      />
      <Route path="k/:identity" element={<OpenWith />} />
      <Route
        path=":id"
        element={
          <WithXRay description={threadXRay}>
            <Thread />
          </WithXRay>
        }
      />
    </Routes>
  );
}
