import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { setWorkerUrl } from 'maplibre-gl'
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import '@fontsource-variable/overpass/index.css'
import './index.css'
import App from './App'
import { LanguageProvider } from './i18n/LanguageContext'

setWorkerUrl(maplibreWorkerUrl)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
      <LanguageProvider>
        <App />
      </LanguageProvider>
  </StrictMode>,
)
