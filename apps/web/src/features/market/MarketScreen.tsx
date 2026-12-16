import { Route, Routes } from 'react-router';
import { WithXRay } from '../identity/components';
import { useAutoPermits } from './autoPermits';
import Businesses, { MyCard } from './Businesses';
import Charger from './Charger';
import Home from './Home';
import { useMessagingBridge } from './messagingBridge';
import Mine from './Mine';
import NewOffer from './NewOffer';
import OfferDetail from './OfferDetail';
import ScanCode from './ScanCode';
import StubConversation from './StubConversation';
import Subscriptions from './Subscriptions';
import {
  businessXRay,
  chargerXRay,
  codeXRay,
  conversationXRay,
  detailXRay,
  listXRay,
  mineXRay,
  newXRay,
  subscriptionsXRay,
} from './xray';

/**
 * `/app/sousede`: offers between neighbours, parking, charging, businesses.
 * While this feature is open, the owner's phone confirms reservations of a
 * shared charger by the owner's rules (see autoPermits.ts).
 */
export default function MarketScreen() {
  useMessagingBridge();
  const { refusals } = useAutoPermits();
  return (
    <Routes>
      <Route
        index
        element={
          <WithXRay description={listXRay}>
            <Home />
          </WithXRay>
        }
      />
      <Route
        path="nova"
        element={
          <WithXRay description={newXRay}>
            <NewOffer />
          </WithXRay>
        }
      />
      <Route
        path="nabidka/:hash"
        element={
          <WithXRay description={detailXRay}>
            <OfferDetail />
          </WithXRay>
        }
      />
      <Route
        path="moje"
        element={
          <WithXRay description={mineXRay}>
            <Mine refusals={refusals} />
          </WithXRay>
        }
      />
      <Route
        path="odber"
        element={
          <WithXRay description={subscriptionsXRay}>
            <Subscriptions />
          </WithXRay>
        }
      />
      <Route
        path="podniky"
        element={
          <WithXRay description={businessXRay}>
            <Businesses />
          </WithXRay>
        }
      />
      <Route
        path="karta"
        element={
          <WithXRay description={businessXRay}>
            <MyCard />
          </WithXRay>
        }
      />
      <Route
        path="kod"
        element={
          <WithXRay description={codeXRay}>
            <ScanCode />
          </WithXRay>
        }
      />
      <Route
        path="nabijecka/:hash"
        element={
          <WithXRay description={chargerXRay}>
            <Charger />
          </WithXRay>
        }
      />
      <Route
        path="zprava/:offer/:who"
        element={
          <WithXRay description={conversationXRay}>
            <StubConversation />
          </WithXRay>
        }
      />
    </Routes>
  );
}
