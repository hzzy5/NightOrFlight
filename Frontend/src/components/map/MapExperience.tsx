import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getCompare, getStationConnections, getStations } from '../../api/client'
import { useLanguage } from '../../i18n/useLanguage'
import { useTheme } from '../../theme/useTheme'
import type { CompareResponse, Connection, Station } from '../../types/api'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'
import { EuropeMap, type EuropeMapHandle } from './EuropeMap'
import { SearchPanel } from './SearchPanel'

interface MapExperienceProps {
  onCompareReady: (comparison: CompareResponse | null) => void
  onOpenCompare: () => void
}

export function MapExperience({ onCompareReady, onOpenCompare }: MapExperienceProps) {
  const { t } = useLanguage()
  const { theme } = useTheme()
  const mapRef = useRef<EuropeMapHandle | null>(null)

  const [stations, setStations] = useState<Station[]>([])
  const [nearbyCount, setNearbyCount] = useState<number>(0)
  const [hasUserLocation, setHasUserLocation] = useState(false)
  const [startStation, setStartStation] = useState<Station | null>(null)
  const [destinationStation, setDestinationStation] = useState<Station | null>(null)
  const [connectionsState, setConnectionsState] = useState<{
    stationId: string
    items: Connection[]
  } | null>(null)
  const [comparisonState, setComparisonState] = useState<{
    key: string
    data: CompareResponse
  } | null>(null)
  const [fullscreen, setFullscreen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const connections = useMemo(
    () =>
      startStation && connectionsState?.stationId === startStation.id ? connectionsState.items : [],
    [startStation, connectionsState],
  )
  const routeKey =
    startStation && destinationStation ? `${startStation.id}:${destinationStation.id}` : null
  const comparison =
    routeKey && comparisonState?.key === routeKey ? comparisonState.data : null

  // Initial stations load
  useEffect(() => {
    let cancelled = false
    getStations()
      .then((res) => {
        if (cancelled) return
        setStations(res.stations)
        setNearbyCount(res.count)
      })
      .catch(() => {
        if (!cancelled) setStations([])
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Load direct connections whenever startStation changes
  useEffect(() => {
    if (!startStation) return
    const stationId = startStation.id
    let cancelled = false
    getStationConnections(stationId)
      .then((res) => {
        if (!cancelled) setConnectionsState({ stationId, items: res.connections })
      })
      .catch(() => {
        if (!cancelled) setConnectionsState({ stationId, items: [] })
      })
    return () => {
      cancelled = true
    }
  }, [startStation])

  // Load route comparison whenever start & destination are both set
  useEffect(() => {
    if (!startStation || !destinationStation) {
      onCompareReady(null)
      return
    }
    const key = `${startStation.id}:${destinationStation.id}`
    let cancelled = false
    getCompare({ from: startStation.id, to: destinationStation.id })
      .then((res) => {
        if (cancelled) return
        setComparisonState({ key, data: res })
        onCompareReady(res)
      })
      .catch(() => {
        if (cancelled) return
        onCompareReady(null)
      })
    return () => {
      cancelled = true
    }
  }, [startStation, destinationStation, onCompareReady])

  // Resize MapLibre canvas when fullscreen changes
  useEffect(() => {
    const timer = window.setTimeout(() => {
      mapRef.current?.resize()
    }, 60)
    return () => window.clearTimeout(timer)
  }, [fullscreen])

  const showTemporaryToast = useCallback((message: string) => {
    setToast(message)
    window.setTimeout(() => setToast(null), 3200)
  }, [])

  const handleSelectStart = useCallback(
    (station: Station) => {
      setStartStation(station)
      setDestinationStation(null)
      mapRef.current?.flyTo(station.lon, station.lat, 5.2)
    },
    [],
  )

  const handleSelectDestination = useCallback(
    (station: Station) => {
      if (!startStation) {
        // If user picks destination first, find a default reachable origin or set as start
        setStartStation(station)
        setDestinationStation(null)
        mapRef.current?.flyTo(station.lon, station.lat, 5.2)
        return
      }
      if (station.id === startStation.id) return
      const fullStation = stations.find((s) => s.id === station.id) ?? station
      setDestinationStation(fullStation)
    },
    [startStation, stations],
  )

  const handleMapStationClick = useCallback(
    (station: Station) => {
      if (!startStation) {
        handleSelectStart(station)
        return
      }
      if (station.id === startStation.id) {
        setDestinationStation(null)
        return
      }
      const isReachable = connections.some((c) => c.destination.id === station.id)
      if (isReachable) {
        setDestinationStation(station)
      } else {
        handleSelectStart(station)
      }
    },
    [startStation, connections, handleSelectStart],
  )

  const handleMapConnectionClick = useCallback(
    (connection: Connection) => {
      const dest = stations.find((s) => s.id === connection.destination.id)
      if (dest) {
        setDestinationStation(dest)
      }
    },
    [stations],
  )

  const handleBack = () => {
    if (destinationStation) {
      setDestinationStation(null)
      return
    }
    if (startStation) {
      setStartStation(null)
      mapRef.current?.resetView()
    }
  }

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      mapRef.current?.resetView()
      showTemporaryToast(t.map.locationError)
      return
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords
        mapRef.current?.flyTo(longitude, latitude, 5.6)
        getStations({ lat: latitude, lon: longitude, radius_km: 500 })
          .then((res) => {
            setHasUserLocation(true)
            setNearbyCount(res.count > 0 ? res.count : stations.length)
          })
          .catch(() => {
            setHasUserLocation(false)
          })
      },
      () => {
        mapRef.current?.resetView()
        showTemporaryToast(t.map.locationError)
      },
      { timeout: 6000 },
    )
  }

  const handleCompareTrigger = () => {
    if (fullscreen) {
      setFullscreen(false)
    }
    onOpenCompare()
  }

  return (
    <div className={`app-shell ${fullscreen ? 'app-shell--fullscreen' : ''}`}>
      <EuropeMap
        key={theme}
        theme={theme}
        ref={mapRef}
        stations={stations}
        connections={connections}
        startStation={startStation}
        destinationStation={destinationStation}
        comparison={comparison}
        onSelectStation={handleMapStationClick}
        onSelectConnection={handleMapConnectionClick}
      />

      <SearchPanel
        startStation={startStation}
        destinationStation={destinationStation}
        connections={connections}
        comparison={comparison}
        nearbyCount={nearbyCount}
        hasUserLocation={hasUserLocation}
        onSelectStart={handleSelectStart}
        onSelectDestination={handleSelectDestination}
        onClearStart={() => {
          setStartStation(null)
          setDestinationStation(null)
          mapRef.current?.resetView()
        }}
        onClearDestination={() => setDestinationStation(null)}
        onBack={handleBack}
        onOpenCompare={handleCompareTrigger}
      />

      {startStation && destinationStation && (
        <div className="route-chip">
          <span className="chip-train">
            <Icon name="train" size={17} />
          </span>
          <span>
            <small>{t.map.selectedRouteLabel}</small>
            <strong>
              {startStation.city} → {destinationStation.city}
            </strong>
          </span>
          <Button
            kind="ghost"
            onClick={() => setDestinationStation(null)}
            ariaLabel={t.map.deselectRoute}
          >
            <Icon name="close" size={18} />
          </Button>
        </div>
      )}

      {comparison && (
        <Button className="compare-button" onClick={handleCompareTrigger}>
          <Icon name="clock" size={18} /> {t.map.compareButton}
        </Button>
      )}

      {!startStation && <div className="map-hint">{t.map.hintEmpty}</div>}
      {startStation && !destinationStation && (
        <div className="map-hint">{t.map.hintSelectLine}</div>
      )}

      {comparison?.flight.available && (
        <button type="button" className="flight-tooltip" onClick={handleCompareTrigger}>
          <Icon name="plane" size={16} />{' '}
          {t.map.compareFlightTooltip(
            comparison.flight.from_airport.iata,
            comparison.flight.to_airport.iata,
          )}
        </button>
      )}

      {toast && <div className="map-toast">{toast}</div>}

      <div className="map-controls">
        <Button
          kind="icon"
          onClick={() => setFullscreen((prev) => !prev)}
          ariaLabel={fullscreen ? t.map.fullscreenClose : t.map.fullscreenOpen}
        >
          <Icon name={fullscreen ? 'minimize' : 'maximize'} size={19} />
        </Button>
        <Button kind="icon" onClick={() => mapRef.current?.zoomIn()} ariaLabel={t.map.zoomIn}>
          +
        </Button>
        <Button kind="icon" onClick={() => mapRef.current?.zoomOut()} ariaLabel={t.map.zoomOut}>
          −
        </Button>
        <Button kind="icon" onClick={handleLocateMe} ariaLabel={t.map.locateMe}>
          <Icon name="locate" size={19} />
        </Button>
      </div>

      <div className="map-attribution">{t.map.attribution}</div>
    </div>
  )
}
