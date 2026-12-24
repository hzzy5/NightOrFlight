import { useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useLanguage } from '../../i18n/useLanguage'
import { useTheme } from '../../theme/useTheme'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'
import { Wordmark } from '../ui/Wordmark'

export function Topbar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { lang, setLang, t } = useLanguage()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const location = useLocation()

  const toggleLanguage = () => {
    setLang(lang === 'de' ? 'en' : 'de')
  }

  const handleCompareClick = () => {
    setMenuOpen(false)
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
    <header className="topbar">
      <Link
        to="/"
        className="wordmark-button"
        onClick={() => {
          setMenuOpen(false)
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }}
      >
        <Wordmark />
      </Link>

      <nav className={`main-nav ${menuOpen ? 'main-nav--open' : ''}`}>
        <NavLink
          to="/"
          end
          className={({ isActive }) => (isActive ? 'nav-active' : '')}
          onClick={() => setMenuOpen(false)}
        >
          {t.nav.compare}
        </NavLink>
        <NavLink
          to="/methodik"
          className={({ isActive }) => (isActive ? 'nav-active' : '')}
          onClick={() => setMenuOpen(false)}
        >
          {t.nav.methodology}
        </NavLink>
        <NavLink
          to="/projekt"
          className={({ isActive }) => (isActive ? 'nav-active' : '')}
          onClick={() => setMenuOpen(false)}
        >
          {t.nav.about}
        </NavLink>
      </nav>

      <div className="top-actions">
        <button
          type="button"
          className="language"
          onClick={toggleLanguage}
          aria-label={lang === 'de' ? 'Switch language to English' : 'Sprache auf Deutsch wechseln'}
        >
          {lang === 'de' ? (
            <>
              <strong>DE</strong>
              <span>/</span>
              <span>EN</span>
            </>
          ) : (
            <>
              <span>DE</span>
              <span>/</span>
              <strong>EN</strong>
            </>
          )}
        </button>

        <Button
          kind="ghost"
          onClick={toggleTheme}
          ariaLabel={theme === 'dark' ? t.nav.toLight : t.nav.toDark}
        >
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
        </Button>

        <Button className="nav-cta" onClick={handleCompareClick}>{t.nav.cta}</Button>

        <Button
          kind="icon"
          className="menu-button"
          onClick={() => setMenuOpen((prev) => !prev)}
          ariaLabel={menuOpen ? t.nav.closeMenu : t.nav.openMenu}
        >
          <Icon name={menuOpen ? 'close' : 'menu'} />
        </Button>
      </div>
    </header>
  )
}
