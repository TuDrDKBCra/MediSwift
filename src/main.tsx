import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ThemeProvider } from './contexts/ThemeContext'
import { registerServiceWorker } from './lib/registerSw.ts'

const params = new URLSearchParams(window.location.search)
if (import.meta.env.DEV && params.get('brandingPreview') === '1') {
  void import('./brandingPreview').then((m) => m.mountBrandingPreview())
} else {
  registerServiceWorker()
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </StrictMode>,
  )
}
