/** The four surfaces of the client (AGENTS.md, Plochy klienta). */
export const SURFACES = [
  { id: 'web', path: '/', label: 'Web města', short: 'Web' },
  { id: 'app', path: '/app', label: 'Aplikace', short: 'Aplikace' },
  { id: 'guide', path: '/pruvodce', label: 'Průvodce okresem', short: 'Průvodce' },
  { id: 'display', path: '/displej', label: 'Displej', short: 'Displej' },
] as const;

export type SurfaceId = (typeof SURFACES)[number]['id'];
