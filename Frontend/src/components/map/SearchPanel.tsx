import { useEffect, useRef, useState } from 'react'
import { getStations } from '../../api/client'
import { getStationCountryLabel } from '../../api/mockService'
import { useLanguage } from '../../i18n/useLanguage'
import { formatDuration, formatNumber } from '../../i18n/translations'
import type { CompareResponse, Connection, Station } from '../../types/api'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'
import { LocationInput } from '../ui/LocationInput'
import { Wordmark } from '../ui/Wordmark'

interface SearchPanelProps {
  startStation: Station | null
  destinationStation: Station | null
  connections: Connection[]
  comparison: CompareResponse | null
  nearbyCount: number
  hasUserLocation: boolean
  onSelectStart: (station: Station) => void
  onSelectDestination: (station: Station) => void
  onClearStart: () => void
  onClearDestination: () => void
  onBack: () => void
  onOpenCompare: () => void
}

export function SearchPanel({
  startStation,
  destinationStation,
  connections,
  comparison,
  nearbyCount,
  hasUserLocation,
  onSelectStart,
  onSelectDestination,
  onClearStart,
  onClearDestination,
  onBack,
  onOpenCompare,
}: SearchPanelProps) {
  const { lang, t } = useLanguage()
  const [activeField, setActiveField] = useState<'start' | 'destination' | null>(null)
  const [draftStartQuery, setDraftStartQuery] = useState<string | null>(null)
  const [draftDestQuery, setDraftDestQuery] = useState<string | null>(null)
  const [suggestions, setSuggestions] = useState<Station[]>([])
  const inputsWrapperRef = useRef<HTMLDivElement | null>(null)

  const startQuery = draftStartQuery ?? startStation?.name ?? ''
  const destQuery = draftDestQuery ?? destinationStation?.name ?? ''

  // Fetch filtered station suggestions through API client
  useEffect(() => {
    if (!activeField) return
    let cancelled = false

    const query = activeField === 'start' ? startQuery : destQuery
    const trimmed =
      (activeField === 'start' && startStation && query === startStation.name) ||
      (activeField === 'destination' && destinationStation && query === destinationStation.name)
        ? ''
        : query

    getStations({
      q: trimmed,
      reachable_from: activeField === 'destination' && startStation ? startStation.id : undefined,
    })
      .then((res) => {
        if (!cancelled) setSuggestions(res.stations)
      })
      .catch(() => {
        if (!cancelled) setSuggestions([])
      })

    return () => {
      cancelled = true
    }
  }, [activeField, startQuery, destQuery, startStation, destinationStation])

  // Close suggestion dropdown when clicking outside
  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (!inputsWrapperRef.current?.contains(event.target as Node)) {
        setActiveField(null)
        setDraftStartQuery(null)
        setDraftDestQuery(null)
      }
    }
    window.addEventListener('pointerdown', onPointerDown)
    return () => window.removeEventListener('pointerdown', onPointerDown)
  }, [])

  const showBack = Boolean(startStation || destinationStation)

  return (
    <aside className="search-panel">
      <div className="brand-row">
        {showBack && (
          <Button kind="icon" onClick={onBack} ariaLabel={t.searchPanel.back}>
            <Icon name="back" />
          </Button>
        )}
        <Wordmark />
      </div>

      <div className="panel-copy">
        <h1>
          {t.searchPanel.headingLine1}
          <br />
          {t.searchPanel.headingLine2}
        </h1>
        <p className="intro">{t.searchPanel.intro}</p>
      </div>

      <div className="inputs" ref={inputsWrapperRef}>
        <LocationInput
          id="start-station-input"
          label={t.searchPanel.startLabel}
          value={startQuery}
          placeholder={t.searchPanel.startPlaceholder}
          clearLabel={t.searchPanel.clearSelection}
          onFocus={() => setActiveField('start')}
          onChange={(value) => {
            setDraftStartQuery(value)
            setActiveField('start')
            if (!value) onClearStart()
          }}
          onClear={() => {
            setDraftStartQuery(null)
            onClearStart()
            setActiveField('start')
          }}
        />

        <div className="input-connector" />

        <LocationInput
          id="destination-station-input"
          label={t.searchPanel.destinationLabel}
          value={destQuery}
          placeholder={t.searchPanel.destinationPlaceholder}
          clearLabel={t.searchPanel.clearSelection}
          onFocus={() => setActiveField('destination')}
          onChange={(value) => {
            setDraftDestQuery(value)
            setActiveField('destination')
            if (!value) onClearDestination()
          }}
          onClear={() => {
            setDraftDestQuery(null)
            onClearDestination()
            setActiveField('destination')
          }}
        />

        {activeField && (
          <div className="suggestions" role="listbox">
            <p>{t.searchPanel.stationsHeading}</p>
            {suggestions.length === 0 ? (
              <div className="suggestions-empty">{t.searchPanel.noResults}</div>
            ) : (
              suggestions.map((station) => {
                const countryName = getStationCountryLabel(station.id, lang) || station.country
                return (
                  <button
                    key={station.id}
                    type="button"
                    role="option"
                    aria-selected={
                      (activeField === 'start' && startStation?.id === station.id) ||
                      (activeField === 'destination' && destinationStation?.id === station.id)
                    }
                    onClick={() => {
                      if (activeField === 'start') {
                        setDraftStartQuery(null)
                        setDraftDestQuery(null)
                        onSelectStart(station)
                      } else {
                        setDraftDestQuery(null)
                        onSelectDestination(station)
                      }
                      setActiveField(null)
                    }}
                  >
                    <span className="suggestion-icon">
                      <Icon name="train" size={18} />
                    </span>
                    <span>
                      <strong>{station.name}</strong>
                      <small>
                        {station.city}, {countryName}
                      </small>
                    </span>
                  </button>
                )
              })
            )}
          </div>
        )}
      </div>

      {/* State 1: Empty */}
      {!startStation && (
        <div className="nearby">
          <span className="status-dot" />
          <span>
            <strong>{t.searchPanel.nearbyCount(nearbyCount, hasUserLocation)}</strong>
          </span>
        </div>
      )}

      {/* State 2: Start chosen, no destination yet -> show direct connections */}
      {startStation && !destinationStation && (
        <>
          <div className="route-list">
            <p>{t.searchPanel.departuresFrom(startStation.name)}</p>
            {connections.map((conn) => (
              <button
                key={conn.route_id}
                type="button"
                onClick={() => {
                  onSelectDestination({
                    id: conn.destination.id,
                    name: conn.destination.name,
                    city: conn.destination.city ?? conn.destination.name,
                    country: conn.destination.country ?? '',
                    lat: conn.destination.lat,
                    lon: conn.destination.lon,
                    connection_count: 1,
                  })
                }}
              >
                <span className="line-swatch" />
                <span>
                  <strong>{conn.train_name}</strong>
                  <small>
                    {conn.destination.city ?? conn.destination.name} ·{' '}
                    {formatDuration(conn.duration_minutes, lang)}
                  </small>
                </span>
                <Icon name="arrow" size={18} />
              </button>
            ))}
          </div>

          <div className="route-summary">
            <span>
              <Icon name="train" />
            </span>
            <div>
              <small>{t.searchPanel.fromStation(startStation.name)}</small>
              <strong>{t.searchPanel.directConnectionsCount(connections.length)}</strong>
            </div>
          </div>
        </>
      )}

      {/* State 3: Full route selected */}
      {startStation && destinationStation && comparison && (
        <div className="selected-summary">
          <div className="mode-row">
            <span>
              <Icon name="train" />
            </span>
            <div>
              <small>{t.searchPanel.nightTrainBadge}</small>
              <strong>
                {comparison.train.from_station.name} → {comparison.train.to_station.name}
              </strong>
              <p>
                {t.searchPanel.directConnectionSummary(
                  formatDuration(comparison.train.duration_minutes, lang),
                )}
              </p>
            </div>
          </div>

          <div className="eco-note">
            <Icon name="leaf" size={18} />
            <span>
              {t.searchPanel.co2SavingsPrefix}{' '}
              <strong>
                {formatNumber(comparison.savings.co2_kg, lang, 0)} {t.searchPanel.co2SavingsUnit}
              </strong>
            </span>
          </div>

          <Button className="full" onClick={onOpenCompare}>
            <Icon name="clock" size={17} /> {t.map.compareButton}
          </Button>
        </div>
      )}
    </aside>
  )
}
