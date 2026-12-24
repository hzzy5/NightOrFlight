import type {
  CompareResponse,
  ConnectionsResponse,
  GetCompareParams,
  GetStationsParams,
  MetaResponse,
  StationsResponse,
} from '../types/api'
import {
  mockGetCompare,
  mockGetMeta,
  mockGetStationConnections,
  mockGetStations,
} from './mockService'

const USE_MOCK_API = import.meta.env.VITE_USE_MOCK_API !== 'false'
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? ''

function buildQuery(params: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      search.set(key, String(value))
    }
  }
  const qs = search.toString()
  return qs ? `?${qs}` : ''
}

async function fetchJson<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: { Accept: 'application/json' },
  })
  if (!response.ok) {
    throw new Error(`API request failed (${response.status}): ${path}`)
  }
  return (await response.json()) as T
}

export async function getStations(params: GetStationsParams = {}): Promise<StationsResponse> {
  if (USE_MOCK_API) {
    return mockGetStations(params)
  }
  const qs = buildQuery({
    q: params.q,
    lat: params.lat,
    lon: params.lon,
    radius_km: params.radius_km,
    reachable_from: params.reachable_from,
  })
  return fetchJson<StationsResponse>(`/api/stations${qs}`)
}

export async function getStationConnections(stationId: string): Promise<ConnectionsResponse> {
  if (USE_MOCK_API) {
    return mockGetStationConnections(stationId)
  }
  return fetchJson<ConnectionsResponse>(`/api/stations/${encodeURIComponent(stationId)}/connections`)
}

export async function getCompare(params: GetCompareParams): Promise<CompareResponse> {
  if (USE_MOCK_API) {
    return mockGetCompare(params)
  }
  const qs = buildQuery({
    from: params.from,
    to: params.to,
    subtract_sleep: params.subtract_sleep,
    sleep_hours: params.sleep_hours,
    add_airport_overhead: params.add_airport_overhead,
    airport_overhead_hours: params.airport_overhead_hours,
  })
  return fetchJson<CompareResponse>(`/api/compare${qs}`)
}

export async function getMeta(): Promise<MetaResponse> {
  if (USE_MOCK_API) {
    return mockGetMeta()
  }
  return fetchJson<MetaResponse>('/api/meta')
}
