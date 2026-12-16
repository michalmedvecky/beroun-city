import { Route, Routes } from 'react-router';
import { WithXRay } from '../identity/components';
import Debts from './Debts';
import Home from './Home';
import PollScreen from './PollScreen';
import Proposals from './Proposals';
import Workplace from './Workplace';
import { debtsXRay, pollXRay, proposalsXRay, workplaceXRay } from './xray';

/** `/app/rozhodovani`: polls, weekly question, budgets, citizens' proposals, debts, clerk's workplace. */
export default function VotingScreen() {
  return (
    <Routes>
      <Route index element={<Home />} />
      <Route
        path="hlasovani/:hash"
        element={
          <WithXRay description={pollXRay}>
            <PollScreen />
          </WithXRay>
        }
      />
      <Route
        path="navrhy"
        element={
          <WithXRay description={proposalsXRay}>
            <Proposals />
          </WithXRay>
        }
      />
      <Route
        path="zavazky"
        element={
          <WithXRay description={debtsXRay}>
            <Debts />
          </WithXRay>
        }
      />
      <Route
        path="pracoviste"
        element={
          <WithXRay description={workplaceXRay}>
            <Workplace />
          </WithXRay>
        }
      />
    </Routes>
  );
}
