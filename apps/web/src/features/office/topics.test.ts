import { describe, expect, it } from 'vitest';
import { suggestDepartment, topicFromText } from './topics';

const departments = [
  { id: 'a', name: 'Městský úřad Beroun', kind: 'office' },
  { id: 'b', name: 'Odbor dopravy', kind: 'department' },
  { id: 'c', name: 'Odbor životního prostředí', kind: 'department' },
];

describe('department hint', () => {
  it('maps a topic to a department by its name', () => {
    expect(suggestDepartment('doprava', departments)?.id).toBe('b');
    expect(suggestDepartment('zivotni-prostredi', departments)?.id).toBe('c');
  });

  it('falls back to the general office when no department fits', () => {
    expect(suggestDepartment('stavby', departments)?.id).toBe('a');
    expect(suggestDepartment('jine', departments)?.id).toBe('a');
  });

  it('guesses the topic from the text only when none was chosen', () => {
    expect(topicFromText('Kdy opraví lávku u parkoviště?')?.id).toBe('doprava');
    expect(suggestDepartment('jine', departments, 'Hlučí tu popelnice')?.id).toBe('c');
    expect(suggestDepartment('doprava', departments, 'popelnice')?.id).toBe('b');
  });

  it('works with an empty list', () => {
    expect(suggestDepartment('doprava', [])).toBeUndefined();
  });
});
