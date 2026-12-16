/**
 * What the x-ray ("rentgen") says about one screen or feature.
 * Every text is for people, in Czech. Package 14 lists all descriptions together,
 * so each one has to make sense on its own, without the screen next to it.
 */
export interface XRayDescription {
  /** Stable id, e.g. `feature.example` or `surface.app`. */
  id: string;
  /** Name of the screen or feature as people see it. */
  title: string;
  /** Work package that owns the description, e.g. `01-zaklad`. */
  owner: string;
  /** One or two sentences on what the screen does. */
  summary: string;
  /** 1. Which record is created or read here. */
  records: string;
  /** 2. Who signs it. */
  signer: string;
  /** 3a. Where it would live in production. */
  storage: string;
  /** 3b. Who would see it in production. */
  audience: string;
  /** 4a. What is real in the demo. */
  real: string[];
  /** 4b. What is only pretended in the demo ("naoko"). Say it plainly. */
  simulated: string[];
}

/** The last record a feature created or read, handed to the x-ray. */
export interface XRayRecordReport {
  action: 'created' | 'read';
  /** Record type, e.g. `city.beroun.post`. */
  type: string;
  /** The record as data. Shown readable and raw. */
  record: unknown;
  /** Who signed it, in words. Leave out when nobody did. */
  signedBy?: string;
  /** ISO time of the action. */
  at: string;
}
