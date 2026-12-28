import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import {
  GeoJSONSource,
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  type MapLayerMouseEvent,
} from 'maplibre-gl'
import type { Feature, FeatureCollection } from 'geojson'
import type { Theme } from '../../theme/useTheme'
import type { CompareResponse, Connection, Station } from '../../types/api'
import { pointAlong, type LngLat } from './pointAlong'

export interface EuropeMapHandle {
  zoomIn: () => void
  zoomOut: () => void
  flyTo: (lon: number, lat: number, zoom?: number) => void
  resetView: () => void
  resize: () => void
}

interface EuropeMapProps {
  /** Colours are baked into the map style: remount with a new key to change theme */
  theme: Theme
  stations: Station[]
  connections: Connection[]
  startStation: Station | null
  destinationStation: Station | null
  comparison: CompareResponse | null
  onSelectStation: (station: Station) => void
  onSelectConnection: (connection: Connection) => void
}

const DEFAULT_CENTER: [number, number] = [10.8, 49.8]
const DEFAULT_ZOOM = 4.35

// Limits panning to Europe: [west, south], [east, north].
// Wider than the continent so routes at the edge still fit next to the search panel.
const EUROPE_BOUNDS: [[number, number], [number, number]] = [
  [-32, 30],
  [52, 73],
]

// Base map content that does not help when comparing routes
const HIDDEN_SOURCE_LAYERS = new Set([
  'transportation',
  'transportation_name',
  'aeroway',
  'aerodrome_label',
  'building',
  'landuse',
  'landcover',
  'park',
  'waterway',
  'water_name',
])

// Region borders, in the dark and in the light style
const HIDDEN_LAYER_IDS = new Set(['boundary_state', 'boundary_3'])

/** Keeps land, water, country borders and the names of countries and cities */
function isBaseLayerHidden(id: string, sourceLayer: string | undefined): boolean {
  if (HIDDEN_LAYER_IDS.has(id)) return true
  if (sourceLayer === 'place') return !id.includes('country') && !id.includes('city')
  return sourceLayer !== undefined && HIDDEN_SOURCE_LAYERS.has(sourceLayer)
}

const MAP_THEMES = {
  dark: {
    style: 'https://tiles.openfreemap.org/styles/dark',
    ink: '#eaf0ff',
    paper: '#14213f',
    rail: '#ffc85c',
    railMuted: '#8b7a55',
    flight: '#a9c4ff',
    tint: { land: '#1a294b', water: '#0c152c' },
  },
  light: {
    style: 'https://tiles.openfreemap.org/styles/positron',
    ink: '#0b0b0c',
    paper: '#ffffff',
    rail: '#1f7a4d',
    railMuted: '#9fb0a6',
    flight: '#3d3d3f',
    tint: null,
  },
} as const

// One flight takes this long on the map; the train runs to the same scale
const FLIGHT_LAP_MS = 4000

const PLANE_MARKER =
  '<svg viewBox="0 0 24 24" width="30" height="30"><path d="M12 1.5c1 0 1.7 1.2 1.7 2.8V9l8.3 5v2l-8.3-2.5V19l2.5 2v1.5L12 21.5l-4.2 1V21l2.5-2v-5.500L2 16v-2l8.3-5V4.3c0-1.600.7-2.800 1.700-2.800Z"/></svg>'

function buildFlightArc(
  fromLon: number,
  fromLat: number,
  toLon: number,
  toLat: number,
  steps = 36,
): Array<[number, number]> {
  const midLon = (fromLon + toLon) / 2
  const midLat = (fromLat + toLat) / 2
  const dLon = toLon - fromLon
  const dLat = toLat - fromLat
  const dist = Math.hypot(dLon, dLat)
  // Slight perpendicular offset for a clean curved flight path
  const curvature = Math.min(2.2, dist * 0.22)
  const norm = dist || 1
  const ctrlLon = midLon - (dLat / norm) * curvature
  const ctrlLat = midLat + (dLon / norm) * curvature

  const coords: Array<[number, number]> = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const inv = 1 - t
    const lon = inv * inv * fromLon + 2 * inv * t * ctrlLon + t * t * toLon
    const lat = inv * inv * fromLat + 2 * inv * t * ctrlLat + t * t * toLat
    coords.push([lon, lat])
  }
  return coords
}

function emptyFeatureCollection(): FeatureCollection {
  return { type: 'FeatureCollection', features: [] }
}

export const EuropeMap = forwardRef<EuropeMapHandle, EuropeMapProps>(function EuropeMap(
  {
    theme,
    stations,
    connections,
    startStation,
    destinationStation,
    comparison,
    onSelectStation,
    onSelectConnection,
  },
  ref,
) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const [mapReady, setMapReady] = useState(false)

  // Keep latest callbacks in refs so MapLibre listeners never go stale
  const stationsRef = useRef(stations)
  const connectionsRef = useRef(connections)
  const onSelectStationRef = useRef(onSelectStation)
  const onSelectConnectionRef = useRef(onSelectConnection)

  useEffect(() => {
    stationsRef.current = stations
    connectionsRef.current = connections
    onSelectStationRef.current = onSelectStation
    onSelectConnectionRef.current = onSelectConnection
  }, [stations, connections, onSelectStation, onSelectConnection])

  useImperativeHandle(ref, () => ({
    zoomIn: () => mapRef.current?.zoomIn({ duration: 220 }),
    zoomOut: () => mapRef.current?.zoomOut({ duration: 220 }),
    flyTo: (lon: number, lat: number, zoom = 6.2) => {
      mapRef.current?.flyTo({ center: [lon, lat], zoom, duration: 750 })
    },
    resetView: () => {
      mapRef.current?.flyTo({ center: DEFAULT_CENTER, zoom: DEFAULT_ZOOM, duration: 650 })
    },
    resize: () => {
      mapRef.current?.resize()
    },
  }))

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const colors = MAP_THEMES[theme]
    const map = new MapLibreMap({
      container,
      style: colors.style,
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      minZoom: 3,
      maxZoom: 11,
      maxBounds: EUROPE_BOUNDS,
      renderWorldCopies: false,
      attributionControl: false,
      // The wheel belongs to the page until the map has been clicked, one finger always does
      scrollZoom: false,
      cooperativeGestures: window.matchMedia('(pointer: coarse)').matches,
      locale: document.documentElement.lang.startsWith('de')
        ? { 'CooperativeGesturesHandler.MobileHelpText': 'Karte mit zwei Fingern bewegen' }
        : undefined,
    })
    const zoomWithWheel = () => map.scrollZoom.enable()
    const scrollWithWheel = () => map.scrollZoom.disable()
    container.addEventListener('pointerdown', zoomWithWheel)
    container.addEventListener('pointerleave', scrollWithWheel)

    mapRef.current = map

    // Adjust the base map as soon as its style is known, before it is drawn
    map.once('style.load', () => {
      for (const layer of map.getStyle().layers) {
        const sourceLayer = 'source-layer' in layer ? layer['source-layer'] : undefined
        if (isBaseLayerHidden(layer.id, sourceLayer)) {
          map.setLayoutProperty(layer.id, 'visibility', 'none')
        } else if (colors.tint && layer.type === 'background') {
          // The dark base map is neutral grey; shift it to the site's night blue
          map.setPaintProperty(layer.id, 'background-color', colors.tint.land)
        } else if (colors.tint && layer.type === 'fill' && sourceLayer === 'water') {
          map.setPaintProperty(layer.id, 'fill-color', colors.tint.water)
        }
      }
    })

    map.on('load', () => {
      map.addSource('rail-routes', { type: 'geojson', data: emptyFeatureCollection() })
      map.addSource('flight-route', { type: 'geojson', data: emptyFeatureCollection() })
      map.addSource('airports', { type: 'geojson', data: emptyFeatureCollection() })
      map.addSource('stations', { type: 'geojson', data: emptyFeatureCollection() })

      // Secondary / muted rail lines
      map.addLayer({
        id: 'rail-routes-muted',
        type: 'line',
        source: 'rail-routes',
        filter: ['==', ['get', 'active'], false],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': colors.railMuted,
          'line-width': 2.5,
          'line-opacity': 0.65,
        },
      })

      // Active / selectable rail lines
      map.addLayer({
        id: 'rail-routes-active',
        type: 'line',
        source: 'rail-routes',
        filter: ['==', ['get', 'active'], true],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': colors.rail,
          'line-width': ['case', ['==', ['get', 'selected'], true], 4.5, 3.2],
          'line-opacity': 0.95,
        },
      })

      // Transparent wider hit target for easier clicking on rail lines
      map.addLayer({
        id: 'rail-routes-hit',
        type: 'line',
        source: 'rail-routes',
        paint: {
          'line-color': '#000000',
          'line-width': 16,
          'line-opacity': 0,
        },
      })

      // Dashed flight arc
      map.addLayer({
        id: 'flight-route-line',
        type: 'line',
        source: 'flight-route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': colors.flight,
          'line-width': 2.5,
          'line-dasharray': [3, 3],
        },
      })

      // Airport dots & IATA labels
      map.addLayer({
        id: 'airports-circle',
        type: 'circle',
        source: 'airports',
        paint: {
          'circle-radius': 5,
          'circle-color': colors.paper,
          'circle-stroke-color': colors.ink,
          'circle-stroke-width': 2,
        },
      })

      map.addLayer({
        id: 'airports-label',
        type: 'symbol',
        source: 'airports',
        layout: {
          'text-field': ['get', 'iata'],
          'text-font': ['Noto Sans Bold'],
          'text-size': 11,
          'text-offset': [0, 1.3],
          'text-anchor': 'top',
        },
        paint: {
          'text-color': colors.ink,
          'text-halo-color': colors.paper,
          'text-halo-width': 2,
        },
      })

      // Station outer rings
      map.addLayer({
        id: 'stations-ring',
        type: 'circle',
        source: 'stations',
        paint: {
          'circle-radius': ['case', ['==', ['get', 'active'], true], 9, 6.5],
          'circle-color': colors.paper,
          'circle-stroke-color': ['case', ['==', ['get', 'active'], true], colors.rail, colors.ink],
          'circle-stroke-width': ['case', ['==', ['get', 'active'], true], 3, 1.6],
          'circle-opacity': ['case', ['==', ['get', 'faded'], true], 0.35, 1],
          'circle-stroke-opacity': ['case', ['==', ['get', 'faded'], true], 0.35, 1],
        },
      })

      // Station inner dots
      map.addLayer({
        id: 'stations-dot',
        type: 'circle',
        source: 'stations',
        paint: {
          'circle-radius': ['case', ['==', ['get', 'active'], true], 3.5, 2.5],
          'circle-color': ['case', ['==', ['get', 'active'], true], colors.rail, colors.ink],
          'circle-opacity': ['case', ['==', ['get', 'faded'], true], 0.35, 1],
        },
      })

      // Station labels
      map.addLayer({
        id: 'stations-label',
        type: 'symbol',
        source: 'stations',
        layout: {
          'text-field': ['get', 'city'],
          'text-font': ['Noto Sans Bold'],
          'text-size': 12,
          'text-offset': [0.9, -0.7],
          'text-anchor': 'left',
          'text-allow-overlap': false,
        },
        paint: {
          'text-color': colors.ink,
          'text-halo-color': colors.paper,
          'text-halo-width': 2,
          'text-opacity': ['case', ['==', ['get', 'faded'], true], 0.4, 1],
        },
      })

      // Pointer cursors
      for (const layerId of ['stations-ring', 'stations-dot', 'rail-routes-hit']) {
        map.on('mouseenter', layerId, () => {
          map.getCanvas().style.cursor = 'pointer'
        })
        map.on('mouseleave', layerId, () => {
          map.getCanvas().style.cursor = ''
        })
      }

      map.on('click', 'stations-ring', (event: MapLayerMouseEvent) => {
        const stationId = event.features?.[0]?.properties?.id as string | undefined
        if (!stationId) return
        const found = stationsRef.current.find((s) => s.id === stationId)
        if (found) onSelectStationRef.current(found)
      })

      map.on('click', 'rail-routes-hit', (event: MapLayerMouseEvent) => {
        const destId = event.features?.[0]?.properties?.destinationId as string | undefined
        if (!destId) return
        const found = connectionsRef.current.find((c) => c.destination.id === destId)
        if (found) onSelectConnectionRef.current(found)
      })

      setMapReady(true)
    })

    return () => {
      setMapReady(false)
      container.removeEventListener('pointerdown', zoomWithWheel)
      container.removeEventListener('pointerleave', scrollWithWheel)
      map.remove()
      mapRef.current = null
    }
  }, [theme])

  // Update GeoJSON data whenever selection or connections change
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady) return

    const reachableIds = new Set(connections.map((c) => c.destination.id))

    const stationFeatures: Feature[] = stations.map((station) => {
      const isStart = startStation?.id === station.id
      const isDest = destinationStation?.id === station.id
      const isActive = isStart || isDest
      const isFaded = Boolean(
        startStation &&
          !isActive &&
          (destinationStation ? true : !reachableIds.has(station.id)),
      )

      return {
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [station.lon, station.lat],
        },
        properties: {
          id: station.id,
          city: station.city,
          name: station.name,
          active: isActive,
          faded: isFaded,
        },
      }
    })

    const stationsSource = map.getSource('stations') as GeoJSONSource | undefined
    stationsSource?.setData({ type: 'FeatureCollection', features: stationFeatures })

    const railFeatures: Feature[] = connections.map((connection) => {
      const isSelected = destinationStation?.id === connection.destination.id
      const isActive = destinationStation ? isSelected : true
      return {
        type: 'Feature',
        geometry: {
          type: 'LineString',
          coordinates: connection.stops.map((stop) => [stop.lon, stop.lat]),
        },
        properties: {
          routeId: connection.route_id,
          destinationId: connection.destination.id,
          active: isActive,
          selected: isSelected,
        },
      }
    })

    const railSource = map.getSource('rail-routes') as GeoJSONSource | undefined
    railSource?.setData({ type: 'FeatureCollection', features: railFeatures })

    const flightSource = map.getSource('flight-route') as GeoJSONSource | undefined
    const airportsSource = map.getSource('airports') as GeoJSONSource | undefined

    if (comparison?.flight.available) {
      const { from_airport, to_airport } = comparison.flight
      flightSource?.setData({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            geometry: {
              type: 'LineString',
              coordinates: buildFlightArc(
                from_airport.lon,
                from_airport.lat,
                to_airport.lon,
                to_airport.lat,
              ),
            },
            properties: {},
          },
        ],
      })

      airportsSource?.setData({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [from_airport.lon, from_airport.lat] },
            properties: { iata: from_airport.iata, name: from_airport.name },
          },
          {
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [to_airport.lon, to_airport.lat] },
            properties: { iata: to_airport.iata, name: to_airport.name },
          },
        ],
      })
    } else {
      flightSource?.setData(emptyFeatureCollection())
      airportsSource?.setData(emptyFeatureCollection())
    }
  }, [mapReady, stations, connections, startStation, destinationStation, comparison])

  // Send a plane and a train along the selected route, both running to the same time scale
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady || !comparison) return

    const { train, flight } = comparison
    const railPath = train.stops.map((stop): LngLat => [stop.lon, stop.lat])
    const flightPath = flight.available
      ? buildFlightArc(
          flight.from_airport.lon,
          flight.from_airport.lat,
          flight.to_airport.lon,
          flight.to_airport.lat,
        )
      : null
    if (railPath.length < 2) return

    const trainElement = document.createElement('div')
    trainElement.className = 'map-train'
    const trainMarker = new Marker({ element: trainElement }).setLngLat(railPath[0]).addTo(map)

    let planeMarker: Marker | null = null
    if (flightPath) {
      const planeElement = document.createElement('div')
      planeElement.className = 'map-plane'
      planeElement.innerHTML = PLANE_MARKER
      planeMarker = new Marker({ element: planeElement, rotationAlignment: 'map' })
        .setLngLat(flightPath[0])
        .addTo(map)
    }

    const trainLapMs = flightPath
      ? FLIGHT_LAP_MS * (train.duration_minutes / flight.duration_minutes)
      : FLIGHT_LAP_MS * 6

    const place = (trainProgress: number, planeProgress: number) => {
      trainMarker.setLngLat(pointAlong(railPath, trainProgress).position)
      if (planeMarker && flightPath) {
        const { position, bearing } = pointAlong(flightPath, planeProgress)
        planeMarker.setLngLat(position).setRotation(bearing)
      }
    }

    let frame = 0
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      place(0.5, 0.5)
    } else {
      const startedAt = performance.now()
      const tick = (now: number) => {
        const elapsed = Math.max(0, now - startedAt)
        place((elapsed / trainLapMs) % 1, (elapsed / FLIGHT_LAP_MS) % 1)
        frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)
    }

    return () => {
      cancelAnimationFrame(frame)
      trainMarker.remove()
      planeMarker?.remove()
    }
  }, [mapReady, comparison])

  // Fit bounds cleanly when a full route is selected
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady || !startStation || !destinationStation) return

    const bounds = new LngLatBounds()
    bounds.extend([startStation.lon, startStation.lat])
    bounds.extend([destinationStation.lon, destinationStation.lat])
    if (comparison) {
      for (const stop of comparison.train.stops) {
        bounds.extend([stop.lon, stop.lat])
      }
    }

    const isDesktop = window.innerWidth > 680
    map.fitBounds(bounds, {
      padding: isDesktop
        ? { top: 90, bottom: 90, left: 420, right: 90 }
        : { top: 70, bottom: 250, left: 40, right: 40 },
      maxZoom: 6.2,
      duration: 700,
    })
  }, [mapReady, startStation, destinationStation, comparison])

  return (
    <div className="map-canvas">
      <div ref={containerRef} className="map-canvas-inner" />
    </div>
  )
})
