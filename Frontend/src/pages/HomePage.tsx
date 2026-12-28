import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { CompareSection } from '../components/compare/CompareSection'
import { MapExperience } from '../components/map/MapExperience'
import { SkyScene } from '../components/scene/SkyScene'
import { TrainPass } from '../components/scene/TrainPass'
import { Icon } from '../components/ui/Icon'
import { WhenNear } from '../components/ui/WhenNear'
import { useLanguage } from '../i18n/useLanguage'
import type { CompareResponse } from '../types/api'

export function HomePage() {
  const { t } = useLanguage()
  const [comparison, setComparison] = useState<CompareResponse | null>(null)
  const [showCompare, setShowCompare] = useState(false)

  const handleCompareReady = useCallback((data: CompareResponse | null) => {
    setComparison(data)
    if (!data) {
      setShowCompare(false)
    }
  }, [])

  const handleOpenCompare = useCallback(() => {
    setShowCompare(true)
    window.setTimeout(() => {
      document.getElementById('vergleich')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 60)
  }, [])

  return (
    <main className="site-main">
      <section className="hero">
        <SkyScene />
        <div className="hero-inner">
          <h1>
            {t.hero.titleLine1}
            <br />
            {t.hero.titleLine2}
          </h1>
          <p className="hero-subline">{t.hero.subline}</p>
        </div>
      </section>

      <section className="map-section" id="karte">
        <div className="section-intro">
          <div>
            <h2>{t.mapSection.heading}</h2>
          </div>
          <p>{t.mapSection.description}</p>
        </div>
        <div className="map-frame">
          <WhenNear placeholder={<div className="app-shell" />}>
            <MapExperience
              onCompareReady={handleCompareReady}
              onOpenCompare={handleOpenCompare}
            />
          </WhenNear>
        </div>
      </section>

      {showCompare && comparison && (
        <CompareSection data={comparison} onClose={() => setShowCompare(false)} />
      )}

      <TrainPass />

      <section className="impact-section">
        <div className="impact-copy">
          <h2>{t.impact.heading}</h2>
          <p>{t.impact.copy}</p>
        </div>
        <div className="stats">
          <div>
            <strong>14</strong>
            <span>{t.impact.statCo2Label}</span>
            <small>{t.impact.nightTrainLabel}</small>
          </div>
          <div>
            <strong>389</strong>
            <span>{t.impact.statCo2Label}</span>
            <small>{t.impact.flightLabel}</small>
          </div>
          <div className="stat-green">
            <strong>7 h</strong>
            <span>{t.impact.sleepStatLabel}</span>
            <small>{t.impact.sleepStatSub}</small>
          </div>
        </div>
      </section>

      <section className="open-data content-section">
        <div>
          <h2>{t.openData.heading}</h2>
          <p>{t.openData.copy}</p>
          <Link
            to="/methodik"
            className="text-link"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          >
            {t.openData.linkLabel} <Icon name="arrow" size={17} />
          </Link>
        </div>
        <div className="source-list">
          <span>
            Back-on-Track <small>ODbL 1.0</small>
          </span>
          <span>
            {t.openData.airportsLabel} <small>CC0 (KAGGLE)</small>
          </span>
          <span>
            OpenStreetMap <small>ODbL 1.0</small>
          </span>
        </div>
      </section>
    </main>
  )
}
