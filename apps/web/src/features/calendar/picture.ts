import { emojiFor } from '../../visual/emoji';
import type { EventView, SourceKey } from './data';

/** Emoji of an event card without a photo, when its title says nothing. */
const SOURCE_EMOJI: Record<SourceKey, string> = {
  city: '🏛️',
  museum: '🏺',
  clubs: '🤝',
  friends: '🎉',
  people: '☕',
  opendata: '📅',
};

/** The big emoji on the picture of an event without a photo. */
export function eventEmoji(event: EventView): string {
  return emojiFor(event.body.title, SOURCE_EMOJI[event.source]);
}
