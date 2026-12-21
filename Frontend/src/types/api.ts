export interface Coordinate {
  lat: number
  lon: number
}

export interface RouteStop extends Coordinate {
  name: string
}

export interface Station extends Coordinate {
  id: string
  name: string
  city: string
  country: string
  connection_count: number
  distance_km?: number
}

export interface StationsResponse {
  count: number
  stations: Station[]
}

export interface StationRef extends Coordinate {
  id: string
  name: string
  city?: string
  country?: string
}

export interface Connection {
  route_id: string
  train_name: string
  operator: string
  destination: StationRef
  duration_minutes: number
  is_direct: boolean
  stops: RouteStop[]
}

export interface ConnectionsResponse {
  origin: StationRef
  connection_count: number
  connections: Connection[]
}

export interface AirportRef extends Coordinate {
  iata: string
  name: string
}

export interface TrainComparison {
  route_id: string
  train_name: string
  operator: string
  from_station: StationRef
  to_station: StationRef
  duration_minutes: number
  effective_duration_minutes: number
  co2_kg: number
  co2_g_per_pkm: number
  is_direct: boolean
  stops: RouteStop[]
  booking_url: string
}

export interface FlightComparison {
  available: boolean
  is_direct: boolean
  from_airport: AirportRef
  to_airport: AirportRef
  duration_minutes: number
  effective_duration_minutes: number
  co2_kg: number
  co2_g_per_pkm: number
  booking_url: string
}

export interface SavingsSummary {
  co2_kg: number
  co2_percent: number
}

export interface CompareResponse {
  distance_km: number
  train: TrainComparison
  flight: FlightComparison
  savings: SavingsSummary
}

export interface DataSourceInfo {
  name: string
  license: string
}

export interface MetaResponse {
  emissions_g_per_pkm: {
    night_train: number
    flight: number
  }
  defaults: {
    sleep_hours: number
    airport_overhead_hours: number
  }
  counts: {
    stations: number
    routes: number
    airports: number
  }
  last_sync_utc: string
  sources: DataSourceInfo[]
}

export interface GetStationsParams {
  q?: string
  lat?: number
  lon?: number
  radius_km?: number
  reachable_from?: string
}

export interface GetCompareParams {
  from: string
  to: string
  subtract_sleep?: boolean
  sleep_hours?: number
  add_airport_overhead?: boolean
  airport_overhead_hours?: number
}
