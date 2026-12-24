import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getMeta } from '../api/client'
import { SkyScene } from '../components/scene/SkyScene'
import { Button } from '../components/ui/Button'
import { Icon } from '../components/ui/Icon'
import { useLanguage } from '../i18n/useLanguage'
import type { MetaResponse } from '../types/api'

export function MethodologyPage() {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const [meta, setMeta] = useState<MetaResponse | null>(null)

  useEffect(() => {
    let cancelled = false
    getMeta()
      .then((res) => {
        if (!cancelled) setMeta(res)
      })
      .catch(() => {
        if (!cancelled) setMeta(null)
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <main className="site-main info-page">
      <SkyScene variant="sky" />
      <div className="info-hero">
        <h1>{t.methodology.title}</h1>
        {meta && (
          <div className="info-live-badge">
            <span className="status-dot" />
            <span>
              {t.methodology.liveStatsPrefix(meta.counts.stations, meta.counts.routes)}
            </span>
          </div>
        )}
      </div>

      <div className="info-groups">
        <section className="info-group">
          <div className="info-group-label">
            <p>{t.methodology.groupCalculation}</p>
          </div>
          <div className="info-cards">
            {t.methodology.cardsCalculation.map((card) => (
              <article key={card.title}>
                <span>{card.badge}</span>
                <h2>{card.title}</h2>
                <p>{card.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="info-group">
          <div className="info-group-label">
            <p>{t.methodology.groupData}</p>
          </div>
          <div className="info-cards">
            {t.methodology.cardsData.map((card) => (
              <article key={card.title}>
                <span>{card.badge}</span>
                <h2>{card.title}</h2>
                <p>{card.text}</p>
              </article>
            ))}
          </div>
        </section>
      </div>

      <div className="info-note">
        <div>
          <h2>{t.methodology.noteHeading}</h2>
          <p>{t.methodology.noteCopy}</p>
        </div>
        <Button
          onClick={() => {
            navigate('/projekt')
            window.scrollTo({ top: 0, behavior: 'smooth' })
          }}
        >
          {t.methodology.noteCta} <Icon name="arrow" size={18} />
        </Button>
      </div>
    </main>
  )
}
