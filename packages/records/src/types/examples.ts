/**
 * Values used in the example bodies of record types. Made up, no real people.
 */
export const EX = {
  identity: 'did:demo:7c1e0f4b9a2d4e6f8a0b1c2d3e4f5a6b',
  identity2: 'did:demo:2b9d8c7e6f5a4b3c2d1e0f9a8b7c6d5e',
  institution: 'did:demo:org:5e4d3c2b1a0f9e8d7c6b5a4f3e2d1c0b',
  deviceKey: 'did:key:z6Mkef5NMsdout7Ghx81E33anCd2oKmF1VxSht47S1Sd3FPJ',
  deviceKey2: 'did:key:z6MkrNvTiG39ZteHVjVdqNAGmzdxvCWHudMbbvYqLLz5izrz',
  hash: 'ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb',
  hash2: '3e23e8160039594a33894f6564e1b1348bbd7a0088d42c4acb73eeaed59c009d',
  hash3: '2e7d2c03a9507ae265ecf5b5356885a53393a2029d241394997265a1a25aefc6',
  /** A placeholder for a signed code (see codes.ts); real codes are longer. */
  code: 'eyJraW5kIjoiZnJpZW5kIn0.c2lnbmF0dXJl.did:key:z6Mkef5NMsdout7Ghx81E33anCd2oKmF1VxSht47S1Sd3FPJ',
  soon: '2026-12-20T17:00:00.000Z',
  soonEnd: '2026-12-20T20:00:00.000Z',
  later: '2027-03-01T00:00:00.000Z',
  /** Husovo náměstí in Beroun, in microdegrees. */
  square: { lat: 49_963_900, lon: 14_072_000 },
  /** The same place snapped to the coarse ~300 m square. */
  squareCoarse: { lat: 49_964_850, lon: 14_072_100 },
} as const;
