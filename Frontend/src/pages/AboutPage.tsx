import { useNavigate } from 'react-router-dom'
import { SkyScene } from '../components/scene/SkyScene'
import { Button } from '../components/ui/Button'
import { Icon } from '../components/ui/Icon'
import { useLanguage } from '../i18n/useLanguage'

export function AboutPage() {
  const { t } = useLanguage()
  const navigate = useNavigate()

  return (
    <main className="site-main info-page">
      <SkyScene variant="sky" />
      <div className="info-hero">
        <h1>{t.about.title}</h1>
        <span>{t.about.intro}</span>
      </div>

      <div className="info-cards">
        {t.about.team.map((member) => (
          <article key={member.name}>
            <span>{member.badge}</span>
            <h2>{member.name}</h2>
            <p>{member.role}</p>
          </article>
        ))}
      </div>

      <div className="info-note">
        <div>
          <h2>{t.about.noteHeading}</h2>
          <p>{t.about.noteCopy}</p>
        </div>
        <Button
          onClick={() => {
            navigate('/methodik')
            window.scrollTo({ top: 0, behavior: 'smooth' })
          }}
        >
          {t.about.noteCta} <Icon name="arrow" size={18} />
        </Button>
      </div>
    </main>
  )
}
