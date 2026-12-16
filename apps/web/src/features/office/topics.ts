/**
 * "Výběr odboru": the citizen picks a topic, the client suggests the department.
 * No AI and no server: a plain table of topics and words in department names.
 */

export interface Topic {
  id: string;
  label: string;
  /** Words (without diacritics, lower case) that the right department's name contains. */
  nameWords: string[];
  /** Words in the text of the question that point to this topic. */
  textWords: string[];
}

export const TOPICS: readonly Topic[] = [
  {
    id: 'doprava',
    label: 'Doprava, parkování, silnice',
    nameWords: ['doprav'],
    textWords: ['parkov', 'silnic', 'chodnik', 'autobus', 'doprav', 'znaceni', 'lavka'],
  },
  {
    id: 'stavby',
    label: 'Stavba, povolení, pergola, plot',
    nameWords: ['stavebn'],
    textWords: ['stavb', 'povoleni', 'pergol', 'plot', 'prístavb', 'pristavb', 'kolaudac'],
  },
  {
    id: 'zivotni-prostredi',
    label: 'Odpad, zeleň, stromy, voda',
    nameWords: ['zivotniho', 'prostredi'],
    textWords: ['odpad', 'popelnic', 'strom', 'zelen', 'kacen', 'voda', 'hluk'],
  },
  {
    id: 'skolstvi',
    label: 'Škola, školka, kultura, sport',
    nameWords: ['skolstvi', 'kultur', 'sport'],
    textWords: ['skol', 'skolk', 'kultur', 'sport', 'hriste', 'krouzek'],
  },
  {
    id: 'socialni',
    label: 'Sociální pomoc, senioři, rodina',
    nameWords: ['socialn'],
    textWords: ['socialn', 'senior', 'davk', 'pece', 'pomoc'],
  },
  {
    id: 'majetek',
    label: 'Pozemky, budovy, údržba majetku města',
    nameWords: ['majetk'],
    textWords: ['pozemek', 'pozemk', 'najem', 'budov', 'udrzb', 'lavick'],
  },
  {
    id: 'jine',
    label: 'Něco jiného',
    nameWords: [],
    textWords: [],
  },
];

/** Lower case without diacritics, for comparing Czech words. */
export function plain(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export interface DepartmentLike {
  id: string;
  name: string;
  kind: string;
}

/** The department that fits a topic best, or the general office, or the first one. */
export function suggestDepartment<D extends DepartmentLike>(
  topicId: string,
  departments: readonly D[],
  text = '',
): D | undefined {
  const byText = !topicId || topicId === 'jine' ? topicFromText(text) : undefined;
  const topic = TOPICS.find((t) => t.id === (byText?.id ?? topicId));
  if (topic?.nameWords.length) {
    const found = departments.find((d) => {
      const name = plain(d.name);
      return topic.nameWords.some((word) => name.includes(word));
    });
    if (found) return found;
  }
  return departments.find((d) => d.kind === 'office') ?? departments[0];
}

/** A guess of the topic from what the person wrote. Only when they chose none. */
export function topicFromText(text: string): Topic | undefined {
  const words = plain(text);
  if (!words.trim()) return undefined;
  return TOPICS.find((t) => t.textWords.some((w) => words.includes(w)));
}
