import { useState } from 'react'
import { DEFAULT_AIRPORT_OVERHEAD_HOURS, DEFAULT_SLEEP_HOURS } from '../../api/mockData'
import { useLanguage } from '../../i18n/useLanguage'
import { formatHoursDecimal, formatNumber } from '../../i18n/translations'
import type { CompareResponse } from '../../types/api'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'
import { Switch } from '../ui/Switch'

interface CompareSectionProps {
  data: CompareResponse
  onClose: () => void
}

export function CompareSection({ data, onClose }: CompareSectionProps) {
  const { lang, t } = useLanguage()
  const [subtractSleep, setSubtractSleep] = useState(true)
  const [addWaiting, setAddWaiting] = useState(true)

  const sleepMinutes = DEFAULT_SLEEP_HOURS * 60
  const waitingMinutes = DEFAULT_AIRPORT_OVERHEAD_HOURS * 60

  const effectiveTrainMinutes = subtractSleep
    ? Math.max(60, data.train.duration_minutes - sleepMinutes)
    : data.train.duration_minutes

  const effectiveFlightMinutes = addWaiting
    ? data.flight.duration_minutes + waitingMinutes
    : data.flight.duration_minutes

  const maxMinutes = Math.max(effectiveTrainMinutes, effectiveFlightMinutes, 8 * 60)

  const trainBarPercent = Math.max(14, (effectiveTrainMinutes / maxMinutes) * 100)
  const flightBarPercent = Math.max(14, (effectiveFlightMinutes / maxMinutes) * 100)

  const fromCity = data.train.from_station.city ?? data.train.from_station.name
  const toCity = data.train.to_station.city ?? data.train.to_station.name

  return (
    <section className="compare compare--embedded" id="vergleich">
      <div className="compare-content">
        <button type="button" className="close-compare" onClick={onClose}>
          <Icon name="close" size={18} /> {t.compare.close}
        </button>

        <div className="compare-title">
          <p>
            {fromCity.toUpperCase()} → {toCity.toUpperCase()}
          </p>
          <h1>{t.compare.title}</h1>
          <span className="compare-distance">
            {t.compare.distanceLabel(formatNumber(data.distance_km, lang, 0))}
          </span>
        </div>

        <div className="route-cards">
          <article className="route-card">
            <div className="card-top">
              <span className="mode-icon mode-icon--train">
                <Icon name="train" />
              </span>
              <span className="card-operator">{data.train.operator}</span>
            </div>
            <p>{t.compare.nightTrain}</p>
            <h2>
              {data.train.from_station.name} <Icon name="arrow" size={18} />{' '}
              {data.train.to_station.name}
            </h2>
            <div className="duration">
              <strong>{formatHoursDecimal(data.train.duration_minutes, lang)}</strong>
              <span>
                {t.compare.hoursUnit}
                <small>{t.compare.directOvernight}</small>
              </span>
            </div>
          </article>

          <article className="route-card">
            <div className="card-top">
              <span className="mode-icon">
                <Icon name="plane" />
              </span>
              <span className="card-operator">
                {data.flight.from_airport.iata} → {data.flight.to_airport.iata}
              </span>
            </div>
            <p>{t.compare.flight}</p>
            <h2>
              {fromCity} {data.flight.from_airport.iata} <Icon name="arrow" size={18} /> {toCity}{' '}
              {data.flight.to_airport.iata}
            </h2>
            <div className="duration">
              <strong>{formatHoursDecimal(data.flight.duration_minutes, lang)}</strong>
              <span>
                {t.compare.hoursUnit}
                <small>
                  {data.flight.is_direct ? t.compare.pureFlightTime : t.compare.indirectFlightNote}
                </small>
              </span>
            </div>
          </article>
        </div>

        <section className="time-section">
          <div className="section-heading">
            <div>
              <p>{t.compare.travelTimeHeading}</p>
            </div>
          </div>

          <div className="bars">
            <div className="bar-row">
              <span>
                <Icon name="train" size={18} /> {t.impact.nightTrainLabel}
              </span>
              <div className="bar-track">
                <div className="bar bar--train" style={{ width: `${trainBarPercent}%` }}>
                  <b>
                    {formatHoursDecimal(effectiveTrainMinutes, lang)} {t.compare.hoursUnit}
                  </b>
                </div>
              </div>
            </div>

            <div className="bar-row">
              <span>
                <Icon name="plane" size={18} /> {t.impact.flightLabel}
              </span>
              <div className="bar-track">
                <div className="bar bar--flight" style={{ width: `${flightBarPercent}%` }}>
                  <b>
                    {formatHoursDecimal(effectiveFlightMinutes, lang)} {t.compare.hoursUnit}
                  </b>
                </div>
              </div>
            </div>
          </div>

          <div className="toggles">
            <Switch
              checked={subtractSleep}
              onChange={() => setSubtractSleep((prev) => !prev)}
              label={t.compare.sleepToggleLabel}
              description={t.compare.sleepToggleDesc(formatNumber(DEFAULT_SLEEP_HOURS, lang, 0))}
            />
            <Switch
              checked={addWaiting}
              onChange={() => setAddWaiting((prev) => !prev)}
              label={t.compare.waitingToggleLabel}
              description={t.compare.waitingToggleDesc(
                formatNumber(DEFAULT_AIRPORT_OVERHEAD_HOURS, lang, 1),
              )}
            />
          </div>
        </section>

        <section className="carbon-section">
          <div className="section-heading">
            <div>
              <p>{t.compare.co2Heading}</p>
            </div>
          </div>

          <div className="carbon-grid">
            <div>
              <span>{t.impact.nightTrainLabel}</span>
              <strong>{formatNumber(data.train.co2_kg, lang, 1)} kg</strong>
              <small>{t.compare.co2PerPkm(data.train.co2_g_per_pkm)}</small>
              <em className="carbon-diff">
                {t.compare.co2DiffVsFlight(formatNumber(data.savings.co2_kg, lang, 1))}
              </em>
            </div>

            <div>
              <span>{t.impact.flightLabel}</span>
              <strong>{formatNumber(data.flight.co2_kg, lang, 1)} kg</strong>
              <small>{t.compare.co2PerPkm(data.flight.co2_g_per_pkm)}</small>
            </div>
          </div>
        </section>

        <div className="booking-grid">
          <Button href={data.train.booking_url} target="_blank">
            <Icon name="train" size={18} /> {t.compare.bookTrain}
          </Button>
          <Button kind="secondary" href={data.flight.booking_url} target="_blank">
            <Icon name="plane" size={18} /> {t.compare.bookFlight}
          </Button>
        </div>
      </div>
    </section>
  )
}
