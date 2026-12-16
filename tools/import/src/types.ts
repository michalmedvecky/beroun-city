/** Where an imported item comes from. Every item carries it. */
export interface ItemSource {
  /** Name of the source for people, e.g. "Web města Beroun". */
  name: string;
  /** Address of the original page or record. */
  url: string;
  /** When we fetched it (ISO). */
  fetchedAt: string;
  license?: string;
}

export type ImportedKind =
  'news' | 'page' | 'lifeSituation' | 'form' | 'contact' | 'board' | 'resolution' | 'openData';

/** Becomes a record of type `city.beroun.content.imported`. */
export interface ImportedItem {
  kind: ImportedKind;
  title: string;
  url: string;
  summary?: string;
  text?: string;
  publishedAt?: string;
  source: ItemSource;
}

/** Becomes a record of type `city.beroun.community.event`. */
export interface EventItem {
  title: string;
  text?: string;
  startsAt: string;
  endsAt?: string;
  placeName?: string;
  url: string;
  source: ItemSource;
}

/** Becomes a record of type `city.beroun.geo.place`. */
export interface PlaceItem {
  name: string;
  kind: string;
  lat: number;
  lon: number;
  municipality?: string;
  text?: string;
  url?: string;
  source: ItemSource;
}

/** What a data file holds. The sentinel keeps imported content recognisable (see check-data). */
export interface StoreFile<T> {
  _importedContent: string;
  name: string;
  recordType: 'imported' | 'event' | 'place' | 'file';
  fetchedAt: string;
  /** For files served as data (addresses, transport): where it all comes from. */
  source?: ItemSource;
  items: T[];
}

export const SENTINEL = 'PŘEVZATÝ OBSAH. Patří jen do data/, do gitu nikdy.';
