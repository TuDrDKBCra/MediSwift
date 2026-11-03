import { BrandLogo } from './BrandLogo';
import { useTheme } from '../contexts/ThemeContext';

export function SplashScreen() {
  const { isDark } = useTheme();

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center transition-colors"
      style={{
        backgroundColor: isDark ? 'var(--swift-navy, #0f1f33)' : 'var(--app-bg-light, #f8fafc)',
        color: isDark ? '#f8fafc' : 'var(--swift-primary, #0B1F3A)',
      }}
    >
      <div className="flex flex-col items-center splash-enter">
        <div className="mb-5 min-h-[6rem] flex items-center justify-center splash-breathe">
          <BrandLogo className="h-24 sm:h-28 max-w-[min(86vw,22rem)]" plain onDark={isDark} />
        </div>
        <p
          className="mt-2 text-sm font-medium"
          style={{ color: isDark ? '#cbd5e1' : '#475569' }}
        >
          Verificando sesión clínica…
        </p>
        <div
          className="mt-6 h-1 w-40 overflow-hidden rounded-full"
          style={{ backgroundColor: isDark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.12)' }}
          role="progressbar"
          aria-label="Cargando"
        >
          <div
            className="splash-bar h-full w-full origin-left rounded-full"
            style={{ backgroundColor: 'var(--swift-accent, #0284c7)' }}
          />
        </div>
      </div>
      <style>{`
        .splash-enter {
          animation: splash-enter 360ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .splash-breathe {
          animation: splash-breathe 1.5s ease-in-out 1 both;
        }
        .splash-bar {
          animation: splash-bar 1.2s cubic-bezier(0.4, 0, 0.2, 1) both;
        }
        @keyframes splash-enter {
          from { opacity: 0; transform: translateY(8px) scale(0.96); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes splash-breathe {
          0%, 100% { transform: scale(1); }
          45% { transform: scale(1.04); }
        }
        @keyframes splash-bar {
          from { transform: scaleX(0); }
          to { transform: scaleX(1); }
        }
      `}</style>
    </div>
  );
}
