import { Route, Routes } from 'react-router';
import { WithXRay } from '../messages/WithXRay';
import Ask from './Ask';
import { CaseDetail, MyCases, NewCase } from './Cases';
import { Appointment, Speed } from './Extras';
import OfficeHub from './OfficeHub';
import { QuestionDetail, QuestionList } from './Questions';
import { Team, Workplace } from './Workplace';
import {
  appointmentXRay,
  askXRay,
  caseXRay,
  casesXRay,
  newCaseXRay,
  questionXRay,
  questionsXRay,
  speedXRay,
  teamXRay,
  workplaceXRay,
} from './xray';

/** `/app/urad`: public questions, cases, the clerk's workplace, speed of answers, appointment. */
export default function OfficeScreen() {
  return (
    <Routes>
      <Route index element={<OfficeHub />} />
      <Route
        path="zeptej-se"
        element={
          <WithXRay description={askXRay}>
            <Ask />
          </WithXRay>
        }
      />
      <Route
        path="dotazy"
        element={
          <WithXRay description={questionsXRay}>
            <QuestionList />
          </WithXRay>
        }
      />
      <Route
        path="dotaz/:hash"
        element={
          <WithXRay description={questionXRay}>
            <QuestionDetail />
          </WithXRay>
        }
      />
      <Route
        path="pripady"
        element={
          <WithXRay description={casesXRay}>
            <MyCases />
          </WithXRay>
        }
      />
      <Route
        path="pripad/novy"
        element={
          <WithXRay description={newCaseXRay}>
            <NewCase />
          </WithXRay>
        }
      />
      <Route
        path="pripad/:id"
        element={
          <WithXRay description={caseXRay}>
            <CaseDetail />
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
      <Route
        path="tym"
        element={
          <WithXRay description={teamXRay}>
            <Team />
          </WithXRay>
        }
      />
      <Route
        path="rychlost"
        element={
          <WithXRay description={speedXRay}>
            <Speed />
          </WithXRay>
        }
      />
      <Route
        path="termin"
        element={
          <WithXRay description={appointmentXRay}>
            <Appointment />
          </WithXRay>
        }
      />
    </Routes>
  );
}
