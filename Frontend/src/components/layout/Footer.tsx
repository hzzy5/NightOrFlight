import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useLanguage } from '../../i18n/useLanguage'
import { Wordmark } from '../ui/Wordmark'

export function Footer() {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const location = useLocation()

  const goToCompare = () => {
    if (location.pathname !== '/') {
      navigate('/')
      window.setTimeout(() => {
        document.getElementById('karte')?.scrollIntoView({ behavior: 'smooth' })
      }, 80)
      return
    }
    document.getElementById('karte')?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <footer className="site-footer">
      <div className="footer-grid">
        <div className="footer-brand">
          <Wordmark />
          <p>{t.footer.tagline}</p>
        </div>

        <div>
          <strong>{t.footer.productHeading}</strong>
          <button type="button" onClick={goToCompare}>
            {t.footer.compareLink}
          </button>
          <Link to="/methodik" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            {t.footer.methodologyLink}
          </Link>
          <Link to="/methodik" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            {t.footer.dataSourcesLink}
          </Link>
        </div>

        <div>
          <strong>{t.footer.projectHeading}</strong>
          <a
            href="https://github.com/"
            target="_blank"
            rel="noopener noreferrer"
          >
            {t.footer.githubLink}
          </a>
          <Link to="/projekt" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            {t.footer.teamLink}
          </Link>
        </div>
      </div>

      <div className="footer-bottom">
        <span>{t.footer.copyright}</span>
        <span>{t.footer.attribution}</span>
      </div>
    </footer>
  )
}
