import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ThemeProvider } from './contexts/ThemeContext'
import { AuthProvider } from './contexts/AuthContext'
import { AppConfigProvider } from './contexts/AppConfigContext'
import { DesignTokenProvider } from './contexts/DesignTokenProvider'
import { TenantWorkspaceBoundary } from './components/layout/TenantWorkspaceBoundary'
import { useTenant } from './hooks/useTenant'
import { registerServiceWorker } from './lib/registerSw.ts'

function RootApp() {
  const { activeTenant } = useTenant();
  return (
    <TenantWorkspaceBoundary key={activeTenant.id} institutionId={activeTenant.id}>
      <App />
    </TenantWorkspaceBoundary>
  );
}

const params = new URLSearchParams(window.location.search)
if (import.meta.env.DEV && params.get('brandingPreview') === '1') {
  void import('./brandingPreview').then((m) => m.mountBrandingPreview())
} else {
  registerServiceWorker()
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <AuthProvider>
        <AppConfigProvider>
          <ThemeProvider>
            <DesignTokenProvider>
              <RootApp />
            </DesignTokenProvider>
          </ThemeProvider>
        </AppConfigProvider>
      </AuthProvider>
    </StrictMode>,
  )
}
