/**
 * Made-up rules of the wallet. There is no parking system or fee register behind
 * them: zones, prices, fees and due dates are only for the demo.
 */
import { pragueDate } from '../today/dates';

export interface Zone {
  id: string;
  name: string;
  /** Kč per hour. */
  rate: number;
}

export const ZONES: readonly Zone[] = [
  { id: 'A', name: 'Zóna A, střed', rate: 40 },
  { id: 'B', name: 'Zóna B, kolem centra', rate: 20 },
  { id: 'C', name: 'Zóna C, okraj', rate: 10 },
];

export const DURATIONS: readonly { minutes: number; label: string }[] = [
  { minutes: 30, label: '30 min' },
  { minutes: 60, label: '1 h' },
  { minutes: 120, label: '2 h' },
  { minutes: 240, label: '4 h' },
];

export const EXTENSIONS: readonly { minutes: number; label: string }[] = [
  { minutes: 30, label: '+ 30 min' },
  { minutes: 60, label: '+ 1 h' },
];

/** Credit every demo wallet starts with (Kč). Not money. */
export const STARTING_CREDIT = 1000;

export function ticketPrice(zone: Zone, minutes: number): number {
  return Math.ceil((zone.rate * minutes) / 60);
}

/** Czech plate: letters and digits only, with a single space kept for reading. */
export function normalizePlate(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^0-9A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isPlate(plate: string): boolean {
  return /^[0-9A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ ]{5,10}$/.test(plate) && plate.replace(/ /g, '').length >= 5;
}

export interface Fee {
  id: 'dog' | 'waste';
  title: string;
  amount: number;
  /** Which month the fee is due in, counted from the current month. */
  dueMonthOffset: number;
}

export const FEES: readonly Fee[] = [
  { id: 'dog', title: 'Poplatek za psa', amount: 200, dueMonthOffset: 0 },
  { id: 'waste', title: 'Poplatek za odpad', amount: 700, dueMonthOffset: 1 },
];

export interface FeeDue {
  fee: Fee;
  /** `YYYY-MM-DD`, last day of the month. Made up for the demo. */
  due: string;
  /** The year of the due date; payments are recorded under it. */
  period: string;
  daysLeft: number;
}

/** The made-up due date: the last day of this month (dog) or the next one (waste). */
export function feeDue(fee: Fee, now: number): FeeDue {
  const [year = 0, month = 1] = pragueDate(now).split('-').map(Number);
  const target = new Date(Date.UTC(year, month - 1 + fee.dueMonthOffset + 1, 0));
  const due = target.toISOString().slice(0, 10);
  const today = Date.UTC(year, month - 1, Number(pragueDate(now).slice(8)));
  return {
    fee,
    due,
    period: String(target.getUTCFullYear()),
    daysLeft: Math.round((target.getTime() - today) / 86_400_000),
  };
}
