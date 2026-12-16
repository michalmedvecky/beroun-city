import type { LabelValue } from './compose';

/** How a label is called for people. */
export const LABEL_NAMES: Record<LabelValue, string> = {
  ok: 'v pořádku',
  hide: 'skryto moderátorem',
  political: 'politický obsah',
  notForKids: 'ne pro děti',
  insult: 'urážka',
  threat: 'výhrůžka',
  nudity: 'nevhodný obrázek',
  spam: 'reklama nebo spam',
};

/** "před 5 min", "včera", … */
export function timeAgo(iso: string, now: number): string {
  const ms = now - Date.parse(iso);
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return 'právě teď';
  if (minutes < 60) return `před ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `před ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'včera';
  if (days < 7) return `před ${days} dny`;
  return new Date(iso).toLocaleDateString('cs-CZ', { day: 'numeric', month: 'numeric' });
}
