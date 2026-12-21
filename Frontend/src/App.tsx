import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Footer } from './components/layout/Footer'
import { Topbar } from './components/layout/Topbar'
import { AboutPage } from './pages/AboutPage'
import { HomePage } from './pages/HomePage'
import { MethodologyPage } from './pages/MethodologyPage'

export default function App() {
  return (
    <BrowserRouter>
      <div className="site">
        <Topbar />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/methodik" element={<MethodologyPage />} />
          <Route path="/projekt" element={<AboutPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <Footer />
      </div>
    </BrowserRouter>
  )
}
