import { RecordTypes, type BodyOf, type RecordItem } from '@beroun/records';
import { useMemo } from 'react';
import { useLiveRecords, useRecords } from '../../records/useRecords';
import { plain } from './topics';

export interface AnswerView {
  hash: string;
  text: string;
  kind: string;
  author: string;
  actingFor: string | null;
  at: string;
}

export interface QuestionView {
  hash: string;
  institution: string;
  title: string;
  text: string;
  topic: string | null;
  author: string;
  at: string;
  answers: AnswerView[];
  /** waiting: nobody answered, forwarded: passed on to another department, answered: has an answer. */
  status: 'waiting' | 'forwarded' | 'answered';
}

export const STATUS_LABELS: Record<QuestionView['status'], string> = {
  waiting: 'čeká na odpověď',
  forwarded: 'předáno dál',
  answered: 'odpovězeno',
};

export function buildQuestions(
  questions: readonly RecordItem[],
  answers: readonly RecordItem[],
): QuestionView[] {
  const bySubject = new Map<string, AnswerView[]>();
  for (const item of answers) {
    const body = item.record.body as BodyOf<'answer'>;
    bySubject.set(body.subject, [
      ...(bySubject.get(body.subject) ?? []),
      {
        hash: item.hash,
        text: body.text,
        kind: body.kind ?? 'answer',
        author: item.record.author,
        actingFor: item.record.actingFor ?? null,
        at: item.receivedAt,
      },
    ]);
  }
  return questions
    .filter((item) => item.record.$type === RecordTypes.question.type)
    .map((item) => {
      const body = item.record.body as BodyOf<'question'>;
      const list = (bySubject.get(item.hash) ?? []).sort((a, b) => a.at.localeCompare(b.at));
      const status: QuestionView['status'] = list.some(
        (a) => a.kind !== 'forwarded' && a.kind !== 'note',
      )
        ? 'answered'
        : list.some((a) => a.kind === 'forwarded')
          ? 'forwarded'
          : 'waiting';
      return {
        hash: item.hash,
        institution: body.institution,
        title: body.title,
        text: body.text,
        topic: body.topic ?? null,
        author: item.record.author,
        at: item.receivedAt,
        answers: list,
        status,
      };
    })
    .sort((a, b) => b.at.localeCompare(a.at));
}

/** Public questions and their answers of the chosen instance, live. */
export function useQuestions() {
  const { instance } = useRecords();
  const questions = useLiveRecords({ type: RecordTypes.question.type, instance, limit: 200 });
  const answers = useLiveRecords({ type: RecordTypes.answer.type, instance, limit: 200 });
  const list = useMemo(
    () => buildQuestions(questions.items, answers.items),
    [questions.items, answers.items],
  );
  return { questions: list, error: questions.error ?? answers.error };
}

/** Search in title, text and topic, without diacritics. */
export function searchQuestions(
  list: readonly QuestionView[],
  query: string,
  status: QuestionView['status'] | 'all',
  institution?: string,
): QuestionView[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  return list.filter((q) => {
    if (status !== 'all' && q.status !== status) return false;
    if (institution && q.institution !== institution) return false;
    const haystack = plain(`${q.title} ${q.text} ${q.topic ?? ''}`);
    return words.every((w) => haystack.includes(w));
  });
}
