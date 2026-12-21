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
  type MapLayerMouseEvent,
} from 'maplibre-gl'
import type { Feature, FeatureCollection } from 'geojson'
import type { CompareResponse, Connection, Station } from '../../types/api'

export interface EuropeMapHandle {
  zoomIn: () => void
  zoomOut: () => void
  flyTo: (lon: number, lat: number, zoom?: number) => void
  resetView: () => void
  resize: () => void
}

interface EuropeMapProps {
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
const OPENFREEMAP_POSITRON_STYLE = 'https://tiles.openfreemap.org/styles/positron'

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

    const map = new MapLibreMap({
      container,
      style: OPENFREEMAP_POSITRON_STYLE,
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      minZoom: 3,
      maxZoom: 11,
      attributionControl: false,
    })

    mapRef.current = map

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
          'line-color': '#9fb0a6',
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
          'line-color': '#1f7a4d',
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
          'line-color': '#3d3d3f',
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
          'circle-color': '#ffffff',
          'circle-stroke-color': '#0b0b0c',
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
          'text-color': '#0b0b0c',
          'text-halo-color': '#ffffff',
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
          'circle-color': '#ffffff',
          'circle-stroke-color': ['case', ['==', ['get', 'active'], true], '#1f7a4d', '#0b0b0c'],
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
          'circle-color': ['case', ['==', ['get', 'active'], true], '#1f7a4d', '#0b0b0c'],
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
          'text-color': '#0b0b0c',
          'text-halo-color': '#f4f6f4',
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
      map.remove()
      mapRef.current = null
    }
  }, [])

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
