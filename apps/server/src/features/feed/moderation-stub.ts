/**
 * Stand-in for the AI moderator (package 12). It labels new posts and stories
 * that contain a word from a short list, so that the display of labels in the
 * feed (package 05) can be developed and shown. The label is a normal signed
 * record of the `moderator` agent, the same kind package 12 will issue.
 *
 * It decides by a word list only. It understands nothing about meaning, which
 * the x-ray of the feed says. Package 12 replaces it: switch this off with
 * `FEED_MODERATION_STUB=false`.
 */
import { RecordTypes, type BodyOf } from '@beroun/records';
import type { RecordService } from '../../records/index.js';

interface Rule {
  value: BodyOf<'label'>['value'];
  reason: string;
  /** Lower case words without diacritics; a text matches when a word starts with one of them. */
  words: string[];
}

const RULES: Rule[] = [
  {
    value: 'threat',
    reason: 'Text vypadá jako výhrůžka.',
    words: ['zabiju', 'zmlatim', 'podrizu', 'ublizim'],
  },
  {
    value: 'insult',
    reason: 'Text obsahuje urážku.',
    words: ['idiot', 'debil', 'kretén', 'kreten', 'blbec', 'hlupak', 'pitomec', 'lenoch'],
  },
  {
    value: 'spam',
    reason: 'Text vypadá jako reklama nebo spam.',
    words: ['vyhrajte', 'kliknete na odkaz', 'zbohatnete'],
  },
];

export function fold(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** The first rule that matches the text, or null. Exported for tests. */
export function matchRule(text: string): { value: Rule['value']; reason: string } | null {
  const plain = fold(text);
  for (const rule of RULES) {
    for (const word of rule.words) {
      const needle = fold(word);
      if (new RegExp(`(^|[^a-z])${needle}`).test(plain)) {
        return { value: rule.value, reason: rule.reason };
      }
    }
  }
  return null;
}

export function installModerationStub(service: RecordService): void {
  service.onRecord((item) => {
    const record = item.record;
    if (record.$type !== RecordTypes.post.type && record.$type !== RecordTypes.story.type) return;
    if (record.visibility !== 'public') return;
    const text = (record.body as { text?: string }).text ?? '';
    const hit = matchRule(text);
    if (!hit) return;
    service
      .signAs(
        { agent: 'moderator' },
        'label',
        { subject: item.hash, value: hit.value, reason: hit.reason, model: 'seznam-slov-zastupka' },
        { instance: record.instance },
      )
      .catch((error: unknown) => console.error('Zástupka moderátora štítek nevydala:', error));
  });
}
