import { createContext, useContext } from 'react'
import type { Language, Translations } from './translations'

export interface LanguageContextValue {
  lang: Language
  setLang: (lang: Language) => void
  t: Translations
}

export const LanguageContext = createContext<LanguageContextValue | null>(null)

export function useLanguage(): LanguageContextValue {
  const context = useContext(LanguageContext)
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider')
  }
  return context
}
