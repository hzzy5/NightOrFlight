import { useEffect, useState, type ReactNode } from 'react'
import { TRANSLATIONS, type Language } from './translations'
import { LanguageContext } from './useLanguage'

const STORAGE_KEY = 'night-or-flight-lang'

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY)
      if (stored === 'de' || stored === 'en') return stored
    } catch {
      // Ignore storage access failures
    }
    return 'de'
  })

  useEffect(() => {
    document.documentElement.lang = lang
    try {
      window.localStorage.setItem(STORAGE_KEY, lang)
    } catch {
      // Ignore storage access failures
    }
  }, [lang])

  const setLang = (next: Language) => {
    setLangState(next)
  }

  return (
    <LanguageContext.Provider value={{ lang, setLang, t: TRANSLATIONS[lang] }}>
      {children}
    </LanguageContext.Provider>
  )
}
