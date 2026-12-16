import { describe, expect, it } from 'vitest';
import { serviceRunsOn, stopNames, upcomingDepartures, type TransportData } from './transport';

const data: TransportData = {
  stops: [
    { id: 'a1', name: 'Beroun,,nádraží' },
    { id: 'a2', name: 'Beroun,,nádraží' },
    { id: 'b1', name: 'Beroun,,Hlinky' },
  ],
  routes: [
    { id: 'r1', shortName: 'S7', type: 2 },
    { id: 'r2', shortName: '861', type: 3 },
  ],
  services: [
    {
      id: 'wd',
      days: [true, true, true, true, true, false, false],
      start: '20261201',
      end: '20261231',
      added: [],
      removed: ['20261224'],
    },
    {
      id: 'we',
      days: [false, false, false, false, false, true, true],
      start: '20261201',
      end: '20261231',
      added: ['20261225'],
      removed: [],
    },
  ],
  departures: [
    { stopId: 'a1', routeId: 'r1', headsign: 'Praha', time: '07:10:00', serviceId: 'wd' },
    { stopId: 'a2', routeId: 'r1', headsign: 'Praha', time: '07:40:00', serviceId: 'wd' },
    { stopId: 'a1', routeId: 'r2', headsign: 'Hořovice', time: '08:05:00', serviceId: 'wd' },
    { stopId: 'a1', routeId: 'r2', headsign: 'Hořovice', time: '08:05:00', serviceId: 'wd' },
    { stopId: 'a1', routeId: 'r2', headsign: 'Zdice', time: '09:00:00', serviceId: 'we' },
    { stopId: 'b1', routeId: 'r2', headsign: 'Jinam', time: '08:00:00', serviceId: 'wd' },
    { stopId: 'a1', routeId: 'r1', headsign: 'Praha', time: '25:10:00', serviceId: 'wd' },
  ],
};

// 2026-12-16 is a Wednesday; 06:50 in Prague is 05:50 UTC.
const wednesday = Date.parse('2026-12-16T05:50:00.000Z');

describe('jízdní řád', () => {
  it('řídí se dnem v týdnu, výjimkami a rozsahem platnosti', () => {
    const [wd, we] = data.services as [(typeof data.services)[0], (typeof data.services)[0]];
    expect(serviceRunsOn(wd, '2026-12-16', 2)).toBe(true);
    expect(serviceRunsOn(wd, '2026-12-19', 5)).toBe(false);
    expect(serviceRunsOn(wd, '2026-12-24', 3)).toBe(false);
    expect(serviceRunsOn(we, '2026-12-25', 4)).toBe(true);
    expect(serviceRunsOn(wd, '2027-01-04', 0)).toBe(false);
  });

  it('vybere nejbližší odjezdy ze všech nástupišť zastávky bez dvojic a po půlnoci', () => {
    const next = upcomingDepartures(data, 'Beroun,,nádraží', wednesday);
    expect(next.map((d) => `${d.time} ${d.line} ${d.headsign}`)).toEqual([
      '07:10 S7 Praha',
      '07:40 S7 Praha',
      '08:05 861 Hořovice',
    ]);
    expect(next[0]?.kind).toBe('train');
    expect(next[2]?.kind).toBe('bus');
  });

  it('už odjeté nepočítá', () => {
    const late = Date.parse('2026-12-16T07:30:00.000Z');
    expect(upcomingDepartures(data, 'Beroun,,nádraží', late)).toEqual([]);
  });

  it('zpoždění ukáže jen když ho zná', () => {
    const live = [
      {
        stop: 'Beroun',
        line: 'S7',
        headsign: 'Praha',
        scheduled: '2026-12-16T06:10:00.000Z',
        predicted: '2026-12-16T06:14:00.000Z',
        delaySeconds: 240,
      },
    ];
    const next = upcomingDepartures(data, 'Beroun,,nádraží', wednesday, live);
    expect(next[0]?.delayMinutes).toBe(4);
    expect(next[1]?.delayMinutes).toBeNull();
  });

  it('názvy zastávek jsou jedinečné a seřazené', () => {
    expect(stopNames(data.stops)).toEqual(['Beroun,,Hlinky', 'Beroun,,nádraží']);
  });
});
