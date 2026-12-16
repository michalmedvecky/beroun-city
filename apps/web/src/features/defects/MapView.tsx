import type * as MapLibreModule from 'maplibre-gl';
import type { GeoJSONSource } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { useConfig, type ConfigResponse } from '../today/data';
import { TOWN_CENTER, type DefectState } from './kinds';
import styles from './MapView.module.css';

export interface MapPin {
  id: string;
  /** Microdegrees. */
  lat: number;
  lon: number;
  /** Defects: the state gives the colour. Other users (package 11) pass `tone` instead. */
  state?: DefectState;
  /** Name of a CSS variable for the pin colour, e.g. `--color-success`. Wins over `state`. */
  tone?: string;
  /** Accessible name of the pin in the flat map. Default: "Závada, <state>". */
  label?: string;
}

export interface MapPoint {
  lat: number;
  lon: number;
}

export interface MapViewProps {
  pins: readonly MapPin[];
  selectedId?: string | null;
  /** The place the person is choosing (a marker that follows their taps). */
  pick?: MapPoint | null;
  center?: MapPoint;
  onPick?: (point: MapPoint) => void;
  onSelect?: (id: string) => void;
  label: string;
  /** Start zoom of the GL map (default 13.5). */
  zoom?: number;
  /** Size of the flat map in microdegrees (default: the town). */
  span?: { lat: number; lon: number };
  /** A line to draw (the stops of a trip), in microdegrees. */
  line?: readonly MapPoint[];
}

const toLngLat = (p: MapPoint): [number, number] => [p.lon / 1e6, p.lat / 1e6];

function cssColor(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#888888';
}

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

/**
 * The map of defects: MapLibre GL over OpenStreetMap tiles when the server has a
 * tile address, otherwise (or when the tiles do not load) the pins on a plain
 * background. Without WebGL a simple flat map takes over. Colours come from the
 * theme variables.
 */
export function MapView(props: MapViewProps) {
  const config = useConfig();
  const [mode, setMode] = useState<'loading' | 'gl' | 'plain'>('loading');
  const [tilesFailed, setTilesFailed] = useState(false);

  return (
    <div className={styles.wrap}>
      <div
        className={styles.frame}
        data-testid="map"
        data-map-mode={mode}
        data-tiles-failed={tilesFailed}
      >
        {config ? (
          <GlMap
            {...props}
            config={config}
            onMode={setMode}
            onTilesFailed={() => setTilesFailed(true)}
            hidden={mode === 'plain'}
          />
        ) : null}
        {mode === 'plain' ? <PlainMap {...props} /> : null}
      </div>
      <MapNote config={config} mode={mode} tilesFailed={tilesFailed} />
    </div>
  );
}

function MapNote({
  config,
  mode,
  tilesFailed,
}: {
  config: ConfigResponse | null;
  mode: string;
  tilesFailed: boolean;
}) {
  if (!config) return null;
  const tiles = config.map.tileUrl !== null;
  return (
    <p className={styles.note} data-testid="map-attribution">
      {tiles ? (
        <>
          Podklad:{' '}
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noreferrer noopener"
          >
            {config.map.attribution}
          </a>
          .{' '}
        </>
      ) : null}
      {!tiles || tilesFailed || mode === 'plain'
        ? 'Mapový podklad se nenačetl, piny jsou na prázdném pozadí.'
        : null}
    </p>
  );
}

// ------------------------------------------------------------------ GL

type MapLibre = typeof MapLibreModule;

function GlMap({
  pins,
  selectedId,
  pick,
  center,
  onPick,
  onSelect,
  label,
  zoom,
  line,
  config,
  onMode,
  onTilesFailed,
  hidden,
}: MapViewProps & {
  config: ConfigResponse;
  onMode: (mode: 'gl' | 'plain') => void;
  onTilesFailed: () => void;
  hidden: boolean;
}) {
  const container = useRef<HTMLDivElement>(null);
  const handlers = useRef({ onPick, onSelect });
  const latest = useRef({ pins, selectedId, pick, line });
  const apply = useRef<(() => void) | null>(null);
  useEffect(() => {
    handlers.current = { onPick, onSelect };
  }, [onPick, onSelect]);
  const start = useRef(center ?? TOWN_CENTER);

  useEffect(() => {
    let cancelled = false;
    let cleanup: (() => void) | undefined;
    const element = container.current;
    if (!element) return;
    if (!hasWebGL()) {
      onMode('plain');
      return;
    }
    void (async () => {
      try {
        const [maplibre, workerModule] = (await Promise.all([
          import('maplibre-gl'),
          import('maplibre-gl/dist/maplibre-gl-worker.mjs?url'),
          import('maplibre-gl/dist/maplibre-gl.css'),
        ])) as [MapLibre, { default: string }, unknown];
        if (cancelled) return;
        maplibre.setWorkerUrl(workerModule.default);

        const tiles = config.map.tileUrl;
        const map = new maplibre.Map({
          container: element,
          style: {
            version: 8,
            sources: tiles
              ? {
                  tiles: {
                    type: 'raster',
                    tiles: [tiles],
                    tileSize: 256,
                    maxzoom: config.map.maxZoom,
                  },
                }
              : {},
            layers: [
              {
                id: 'background',
                type: 'background',
                paint: { 'background-color': cssColor('--color-neutral-soft') },
              },
              ...(tiles ? [{ id: 'tiles', type: 'raster' as const, source: 'tiles' }] : []),
            ],
          },
          center: toLngLat(start.current),
          zoom: zoom ?? 13.5,
          maxZoom: config.map.maxZoom,
          attributionControl: false,
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
          cooperativeGestures: true,
          locale: {
            'CooperativeGesturesHandler.MobileHelpText': 'Mapu posouvej dvěma prsty.',
            'CooperativeGesturesHandler.WindowsHelpText': 'Mapu posouvej s klávesou Ctrl.',
            'CooperativeGesturesHandler.MacHelpText': 'Mapu posouvej s klávesou ⌘.',
          },
        });
        map.addControl(new maplibre.NavigationControl({ showCompass: false }), 'top-right');

        const featureOf = (pin: MapPin) => ({
          type: 'Feature' as const,
          properties: {
            id: pin.id,
            state: pin.state ?? 'reported',
            selected: false,
            color: pin.tone ? cssColor(pin.tone) : null,
          },
          geometry: { type: 'Point' as const, coordinates: toLngLat(pin) },
        });

        const render = () => {
          const { pins: current, selectedId: sel, pick: picked, line: path } = latest.current;
          const lineSource = map.getSource('line') as GeoJSONSource | undefined;
          lineSource?.setData({
            type: 'FeatureCollection',
            features: path?.length
              ? [
                  {
                    type: 'Feature',
                    properties: {},
                    geometry: { type: 'LineString', coordinates: path.map(toLngLat) },
                  },
                ]
              : [],
          });
          const pinSource = map.getSource('pins') as GeoJSONSource | undefined;
          pinSource?.setData({
            type: 'FeatureCollection',
            features: current.map((pin) => {
              const feature = featureOf(pin);
              feature.properties.selected = pin.id === sel;
              return feature;
            }),
          });
          const pickSource = map.getSource('pick') as GeoJSONSource | undefined;
          pickSource?.setData({
            type: 'FeatureCollection',
            features: picked
              ? [
                  {
                    type: 'Feature',
                    properties: {},
                    geometry: { type: 'Point', coordinates: toLngLat(picked) },
                  },
                ]
              : [],
          });
        };

        const paint = () => {
          if (!map.getLayer('pins')) return;
          map.setPaintProperty('background', 'background-color', cssColor('--color-neutral-soft'));
          map.setPaintProperty('pins', 'circle-color', [
            'coalesce',
            ['get', 'color'],
            [
              'match',
              ['get', 'state'],
              'resolved',
              cssColor('--color-success'),
              'accepted',
              cssColor('--color-warn'),
              cssColor('--color-danger'),
            ],
          ]);
          map.setPaintProperty('line', 'line-color', cssColor('--color-accent'));
          map.setPaintProperty('pins', 'circle-stroke-color', cssColor('--color-surface'));
          map.setPaintProperty('pins-selected', 'circle-stroke-color', cssColor('--color-ink'));
          map.setPaintProperty('pick', 'circle-color', cssColor('--color-accent'));
          map.setPaintProperty('pick', 'circle-stroke-color', cssColor('--color-surface'));
        };

        map.on('load', () => {
          map.addSource('pins', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          });
          map.addSource('line', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          });
          map.addLayer({
            id: 'line',
            type: 'line',
            source: 'line',
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: { 'line-width': 4, 'line-dasharray': [2, 1.5] },
          });
          map.addSource('pick', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          });
          map.addLayer({
            id: 'pins-selected',
            type: 'circle',
            source: 'pins',
            filter: ['==', ['get', 'selected'], true],
            paint: { 'circle-radius': 15, 'circle-color': 'transparent', 'circle-stroke-width': 3 },
          });
          map.addLayer({
            id: 'pins',
            type: 'circle',
            source: 'pins',
            paint: { 'circle-radius': 9, 'circle-stroke-width': 2 },
          });
          map.addLayer({
            id: 'pick',
            type: 'circle',
            source: 'pick',
            paint: { 'circle-radius': 11, 'circle-stroke-width': 3 },
          });
          paint();
          render();
          onMode('gl');
        });

        map.on('click', (event) => {
          const hit = map.queryRenderedFeatures(event.point, { layers: ['pins'] })[0];
          const id = hit?.properties?.id as string | undefined;
          if (id && handlers.current.onSelect && !handlers.current.onPick) {
            handlers.current.onSelect(id);
            return;
          }
          handlers.current.onPick?.({
            lat: Math.round(event.lngLat.lat * 1e6),
            lon: Math.round(event.lngLat.lng * 1e6),
          });
        });
        map.on('mouseenter', 'pins', () => (map.getCanvas().style.cursor = 'pointer'));
        map.on('mouseleave', 'pins', () => (map.getCanvas().style.cursor = ''));

        map.on('error', (event) => {
          const sourceId = (event as { sourceId?: string }).sourceId;
          if (sourceId === 'tiles') onTilesFailed();
        });

        const themeObserver = new MutationObserver(() => {
          paint();
          render();
        });
        themeObserver.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ['data-theme'],
        });
        apply.current = render;
        cleanup = () => {
          themeObserver.disconnect();
          apply.current = null;
          map.remove();
        };
      } catch {
        if (!cancelled) onMode('plain');
      }
    })();
    return () => {
      cancelled = true;
      cleanup?.();
    };
    // The map is created once per configuration; pins and marker are applied below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config]);

  useEffect(() => {
    latest.current = { pins, selectedId, pick, line };
    apply.current?.();
  }, [pins, selectedId, pick, line]);

  return (
    <div
      ref={container}
      className={styles.gl}
      hidden={hidden}
      role="group"
      aria-label={label}
      data-testid="map-gl"
    />
  );
}

// ------------------------------------------------------------------ flat fallback

const SPAN = { lat: 36_000, lon: 60_000 };

/** A flat map without tiles: pins as buttons on a plain background. Works without WebGL. */
function PlainMap({
  pins,
  selectedId,
  pick,
  center,
  onPick,
  onSelect,
  label,
  span,
  line,
}: MapViewProps) {
  const middle = center ?? TOWN_CENTER;
  const size = span ?? SPAN;
  const percent = (p: MapPoint) => ({
    x: Math.min(97, Math.max(3, 50 + ((p.lon - middle.lon) / size.lon) * 100)),
    y: Math.min(97, Math.max(3, 50 - ((p.lat - middle.lat) / size.lat) * 100)),
  });
  const place = (p: MapPoint) => ({ left: `${percent(p).x}%`, top: `${percent(p).y}%` });
  return (
    <div
      className={styles.plain}
      role="group"
      aria-label={label}
      data-testid="map-plain"
      onClick={(event) => {
        if (!onPick || event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        onPick({
          lat: Math.round(middle.lat - ((event.clientY - rect.top) / rect.height - 0.5) * size.lat),
          lon: Math.round(middle.lon + ((event.clientX - rect.left) / rect.width - 0.5) * size.lon),
        });
      }}
    >
      {line && line.length > 1 ? (
        <svg
          className={styles.line}
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <polyline
            points={line
              .map((p) => percent(p))
              .map((p) => `${p.x},${p.y}`)
              .join(' ')}
          />
        </svg>
      ) : null}
      {pins.map((pin) => (
        <button
          key={pin.id}
          type="button"
          className={`${styles.pin} ${pin.state ? styles[pin.state] : ''} ${pin.id === selectedId ? styles.selected : ''}`}
          style={pin.tone ? { ...place(pin), background: `var(${pin.tone})` } : place(pin)}
          aria-label={pin.label ?? `Závada, ${pin.state ?? ''}`}
          onClick={(event) => {
            event.stopPropagation();
            onSelect?.(pin.id);
          }}
        />
      ))}
      {pick ? <span className={styles.pick} style={place(pick)} aria-hidden="true" /> : null}
    </div>
  );
}
