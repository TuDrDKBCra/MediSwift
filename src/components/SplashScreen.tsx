import { BrandLogo } from './BrandLogo';

export function SplashScreen() {
  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center bg-[#0f1f33] text-slate-50">
      <div className="flex flex-col items-center splash-enter">
        <div className="w-24 h-24 mb-6 relative splash-breathe">
          <div className="relative w-full h-full bg-white rounded-full shadow-[0_8px_32px_rgba(0,106,106,0.35)] flex items-center justify-center p-4">
            <BrandLogo />
          </div>
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">MediSwift</h1>
        <p className="text-[#2dd4bf] mt-2 font-medium">Iniciando sistema…</p>
        <div
          className="mt-6 h-1 w-40 overflow-hidden rounded-full bg-white/10"
          role="progressbar"
          aria-label="Cargando"
        >
          <div className="splash-bar h-full w-full origin-left rounded-full bg-[#2dd4bf]" />
        </div>
      </div>
      <style>{`
        .splash-enter {
          animation: splash-enter 480ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .splash-breathe {
          animation: splash-breathe 1.5s ease-in-out 1 both;
        }
        .splash-bar {
          animation: splash-bar 1.5s cubic-bezier(0.4, 0, 0.2, 1) both;
        }
        @keyframes splash-enter {
          from { opacity: 0; transform: translateY(12px) scale(0.92); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes splash-breathe {
          0%, 100% { transform: scale(1); }
          45% { transform: scale(1.06); }
        }
        @keyframes splash-bar {
          from { transform: scaleX(0); }
          to { transform: scaleX(1); }
        }
      `}</style>
    </div>
  );
}
