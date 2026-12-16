/**
 * The exact place of an offer when the author does not publish it to everyone.
 * It stays in the author's browser and leaves it only when the author puts it
 * into a conversation (a card). In the demo that is the whole "sharing with
 * friends": the encrypted delivery is pretended.
 */
import type { Point } from '@beroun/records';

const key = (offer: string) => `beroun.market.exact.${offer}`;

export function saveExact(offer: string, point: Point): void {
  try {
    localStorage.setItem(key(offer), JSON.stringify(point));
  } catch {
    // Private mode: the author will have to choose the place again.
  }
}

export function loadExact(offer: string): Point | null {
  try {
    const text = localStorage.getItem(key(offer));
    return text ? (JSON.parse(text) as Point) : null;
  } catch {
    return null;
  }
}

export function formatPoint(point: Point): string {
  const lat = (point.lat / 1e6).toFixed(5).replace('.', ',');
  const lon = (point.lon / 1e6).toFixed(5).replace('.', ',');
  return `${lat} N, ${lon} E`;
}
