import { Route, Routes } from 'react-router';
import Children from './Children';
import { WithXRay } from './components';
import Confirm from './Confirm';
import Devices from './Devices';
import Friends from './Friends';
import Institutions from './Institutions';
import Overview from './Overview';
import Profile from './Profile';
import Recovery from './Recovery';
import { VerifyBank, VerifyHub, VerifyOffice, VerifyParent } from './Verify';
import {
  bankXRay,
  childrenXRay,
  confirmXRay,
  devicesXRay,
  friendsXRay,
  institutionsXRay,
  officeXRay,
  parentXRay,
  profileXRay,
  recoveryXRay,
  verifyXRay,
} from './xray';

/** `/app/identita`: identity, tier, verification, friends, devices, recovery, children, institutions. */
export default function IdentityScreen() {
  return (
    <Routes>
      <Route index element={<Overview />} />
      <Route
        path="profil"
        element={
          <WithXRay description={profileXRay}>
            <Profile />
          </WithXRay>
        }
      />
      <Route
        path="overeni"
        element={
          <WithXRay description={verifyXRay}>
            <VerifyHub />
          </WithXRay>
        }
      />
      <Route
        path="overeni/banka"
        element={
          <WithXRay description={bankXRay}>
            <VerifyBank />
          </WithXRay>
        }
      />
      <Route
        path="overeni/urad"
        element={
          <WithXRay description={officeXRay}>
            <VerifyOffice />
          </WithXRay>
        }
      />
      <Route
        path="overeni/rodic"
        element={
          <WithXRay description={parentXRay}>
            <VerifyParent />
          </WithXRay>
        }
      />
      <Route
        path="kamosi"
        element={
          <WithXRay description={friendsXRay}>
            <Friends />
          </WithXRay>
        }
      />
      <Route
        path="zarizeni"
        element={
          <WithXRay description={devicesXRay}>
            <Devices />
          </WithXRay>
        }
      />
      <Route
        path="obnova"
        element={
          <WithXRay description={recoveryXRay}>
            <Recovery />
          </WithXRay>
        }
      />
      <Route
        path="deti"
        element={
          <WithXRay description={childrenXRay}>
            <Children />
          </WithXRay>
        }
      />
      <Route
        path="instituce"
        element={
          <WithXRay description={institutionsXRay}>
            <Institutions />
          </WithXRay>
        }
      />
      <Route
        path="potvrdit"
        element={
          <WithXRay description={confirmXRay}>
            <Confirm />
          </WithXRay>
        }
      />
      <Route path="*" element={<Overview />} />
    </Routes>
  );
}
