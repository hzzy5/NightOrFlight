import type {
  CompareResponse,
  Connection,
  ConnectionsResponse,
  GetCompareParams,
  GetStationsParams,
  MetaResponse,
  RouteStop,
  Station,
  StationsResponse,
} from '../types/api'
import {
  CO2_FLIGHT_G_PER_PKM,
  CO2_TRAIN_G_PER_PKM,
  DEFAULT_AIRPORT_OVERHEAD_HOURS,
  DEFAULT_SLEEP_HOURS,
  MOCK_ROUTES,
  MOCK_STATIONS,
  type MockRouteRecord,
  type MockStationRecord,
} from './mockData'

const EARTH_RADIUS_KM = 6371

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return EARTH_RADIUS_KM * c
}

function round1(value: number): number {
  return Math.round(value * 10) / 10
}

const stationById = new Map<string, MockStationRecord>(MOCK_STATIONS.map((s) => [s.id, s]))

function getDirectionalRoutesForStation(stationId: string): Array<{
  route: MockRouteRecord
  origin: MockStationRecord
  destination: MockStationRecord
  stops: RouteStop[]
}> {
  const result: Array<{
    route: MockRouteRecord
    origin: MockStationRecord
    destination: MockStationRecord
    stops: RouteStop[]
  }> = []

  for (const route of MOCK_ROUTES) {
    if (route.from_id === stationId) {
      const origin = stationById.get(route.from_id)
      const destination = stationById.get(route.to_id)
      if (!origin || !destination) continue
      result.push({
        route,
        origin,
        destination,
        stops: [
          { name: origin.name, lat: origin.lat, lon: origin.lon },
          ...route.intermediate_stops,
          { name: destination.name, lat: destination.lat, lon: destination.lon },
        ],
      })
    } else if (route.to_id === stationId) {
      const origin = stationById.get(route.to_id)
      const destination = stationById.get(route.from_id)
      if (!origin || !destination) continue
      result.push({
        route,
        origin,
        destination,
        stops: [
          { name: origin.name, lat: origin.lat, lon: origin.lon },
          ...[...route.intermediate_stops].reverse(),
          { name: destination.name, lat: destination.lat, lon: destination.lon },
        ],
      })
    }
  }

  return result
}

function connectionCountFor(stationId: string): number {
  return getDirectionalRoutesForStation(stationId).length
}

function toStationDto(record: MockStationRecord, distanceKm?: number): Station {
  return {
    id: record.id,
    name: record.name,
    city: record.city,
    country: record.country,
    lat: record.lat,
    lon: record.lon,
    connection_count: connectionCountFor(record.id),
    ...(distanceKm !== undefined ? { distance_km: round1(distanceKm) } : {}),
  }
}

export async function mockGetStations(params: GetStationsParams = {}): Promise<StationsResponse> {
  let records = [...MOCK_STATIONS]

  if (params.reachable_from) {
    const reachableIds = new Set(
      getDirectionalRoutesForStation(params.reachable_from).map((entry) => entry.destination.id),
    )
    records = records.filter((station) => reachableIds.has(station.id))
  }

  if (params.q && params.q.trim().length > 0) {
    const query = params.q.trim().toLowerCase()
    records = records.filter(
      (station) =>
        station.name.toLowerCase().includes(query) ||
        station.city.toLowerCase().includes(query) ||
        station.country.toLowerCase().includes(query) ||
        station.countryNameDe.toLowerCase().includes(query) ||
        station.countryNameEn.toLowerCase().includes(query) ||
        station.airport.iata.toLowerCase().includes(query),
    )
  }

  let stations: Station[]
  if (params.lat !== undefined && params.lon !== undefined) {
    const radius = params.radius_km ?? 350
    stations = records
      .map((record) => ({
        record,
        distance: haversineKm(params.lat!, params.lon!, record.lat, record.lon),
      }))
      .filter((entry) => entry.distance <= radius)
      .sort((a, b) => a.distance - b.distance)
      .map((entry) => toStationDto(entry.record, entry.distance))
  } else {
    stations = records.map((record) => toStationDto(record))
  }

  return {
    count: stations.length,
    stations,
  }
}

export async function mockGetStationConnections(stationId: string): Promise<ConnectionsResponse> {
  const origin = stationById.get(stationId)
  if (!origin) {
    throw new Error(`Station "${stationId}" not found`)
  }

  const entries = getDirectionalRoutesForStation(stationId)
  const connections: Connection[] = entries.map(({ route, destination, stops }) => ({
    route_id: route.route_id,
    train_name: route.train_name,
    operator: route.operator,
    destination: {
      id: destination.id,
      name: destination.name,
      city: destination.city,
      country: destination.country,
      lat: destination.lat,
      lon: destination.lon,
    },
    duration_minutes: route.duration_minutes,
    is_direct: route.is_direct,
    stops,
  }))

  return {
    origin: {
      id: origin.id,
      name: origin.name,
      city: origin.city,
      country: origin.country,
      lat: origin.lat,
      lon: origin.lon,
    },
    connection_count: connections.length,
    connections,
  }
}

export async function mockGetCompare(params: GetCompareParams): Promise<CompareResponse> {
  const origin = stationById.get(params.from)
  const destination = stationById.get(params.to)
  if (!origin || !destination) {
    throw new Error('Origin or destination station not found')
  }

  const match = getDirectionalRoutesForStation(params.from).find(
    (entry) => entry.destination.id === params.to,
  )
  if (!match) {
    throw new Error(`No direct night train route from ${params.from} to ${params.to}`)
  }

  const subtractSleep = params.subtract_sleep ?? true
  const sleepHours = params.sleep_hours ?? DEFAULT_SLEEP_HOURS
  const addOverhead = params.add_airport_overhead ?? true
  const overheadHours = params.airport_overhead_hours ?? DEFAULT_AIRPORT_OVERHEAD_HOURS

  // Haversine distance between stations (matches methodology specification)
  const distanceKm = round1(haversineKm(origin.lat, origin.lon, destination.lat, destination.lon))

  const trainCo2Kg = round1((distanceKm * CO2_TRAIN_G_PER_PKM) / 1000)
  const flightCo2Kg = round1((distanceKm * CO2_FLIGHT_G_PER_PKM) / 1000)
  const co2SavedKg = round1(Math.max(0, flightCo2Kg - trainCo2Kg))
  const co2SavedPercent = flightCo2Kg > 0 ? round1((co2SavedKg / flightCo2Kg) * 100) : 0

  const sleepMinutes = Math.round(sleepHours * 60)
  const overheadMinutes = Math.round(overheadHours * 60)

  const effectiveTrainMinutes = subtractSleep
    ? Math.max(60, match.route.duration_minutes - sleepMinutes)
    : match.route.duration_minutes

  const effectiveFlightMinutes = addOverhead
    ? match.route.flight_duration_minutes + overheadMinutes
    : match.route.flight_duration_minutes

  const skyscannerUrl = `https://www.skyscanner.de/transport/fluge/${origin.airport.iata.toLowerCase()}/${destination.airport.iata.toLowerCase()}/`

  return {
    distance_km: distanceKm,
    train: {
      route_id: match.route.route_id,
      train_name: match.route.train_name,
      operator: match.route.operator,
      from_station: {
        id: origin.id,
        name: origin.name,
        city: origin.city,
        country: origin.country,
        lat: origin.lat,
        lon: origin.lon,
      },
      to_station: {
        id: destination.id,
        name: destination.name,
        city: destination.city,
        country: destination.country,
        lat: destination.lat,
        lon: destination.lon,
      },
      duration_minutes: match.route.duration_minutes,
      effective_duration_minutes: effectiveTrainMinutes,
      co2_kg: trainCo2Kg,
      co2_g_per_pkm: CO2_TRAIN_G_PER_PKM,
      is_direct: match.route.is_direct,
      stops: match.stops,
      booking_url: match.route.booking_url,
    },
    flight: {
      available: true,
      is_direct: match.route.flight_is_direct,
      from_airport: origin.airport,
      to_airport: destination.airport,
      duration_minutes: match.route.flight_duration_minutes,
      effective_duration_minutes: effectiveFlightMinutes,
      co2_kg: flightCo2Kg,
      co2_g_per_pkm: CO2_FLIGHT_G_PER_PKM,
      booking_url: skyscannerUrl,
    },
    savings: {
      co2_kg: co2SavedKg,
      co2_percent: co2SavedPercent,
    },
  }
}

export async function mockGetMeta(): Promise<MetaResponse> {
  return {
    emissions_g_per_pkm: {
      night_train: CO2_TRAIN_G_PER_PKM,
      flight: CO2_FLIGHT_G_PER_PKM,
    },
    defaults: {
      sleep_hours: DEFAULT_SLEEP_HOURS,
      airport_overhead_hours: DEFAULT_AIRPORT_OVERHEAD_HOURS,
    },
    counts: {
      stations: MOCK_STATIONS.length,
      routes: MOCK_ROUTES.length,
      airports: MOCK_STATIONS.length,
    },
    last_sync_utc: new Date().toISOString(),
    sources: [
      { name: 'Back-on-Track Europe', license: 'ODbL 1.0' },
      { name: 'European Airports & Air Routes (Kaggle)', license: 'CC0' },
      { name: 'OpenStreetMap', license: 'ODbL 1.0' },
    ],
  }
}

export function getStationCountryLabel(stationId: string, lang: 'de' | 'en'): string {
  const station = stationById.get(stationId)
  if (!station) return ''
  return lang === 'de' ? station.countryNameDe : station.countryNameEn
}
