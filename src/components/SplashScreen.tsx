import { BrandLogo } from './BrandLogo';
import { tenantService } from '../services/tenantService';

export function SplashScreen() {
  const activeTenant = tenantService.getActiveTenant();

  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center bg-[#0f1f33] text-slate-50">
      <div className="flex flex-col items-center splash-enter">
        <div className="mb-7 splash-breathe">
          <BrandLogo className="h-24 sm:h-32 max-w-[min(86vw,22rem)]" plain onDark />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          {activeTenant.isNeutral ? 'MediSwift Clinical Platform' : activeTenant.name}
        </h1>
        <p className="text-[#2dd4bf] mt-2 font-medium">Iniciando sistema…</p>
        <div
          className="mt-6 h-1 w-40 overflow-hidden rounded-full bg-white/10"
          role="progressbar"
          aria-label="Cargando"
        >
          <div className="splash-bar h-full w-full origin-left rounded-full bg-[#2dd4bf]" />
        </div>

        {/* Logo MediSwift oficial en pantalla de carga */}
        <div className="mt-8 flex flex-col items-center justify-center gap-1 opacity-85">
          <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-widest">
            Tecnología desarrollada por
          </span>
          <img
            src="/mediswift-logo.png"
            alt="MediSwift"
            className="h-7 w-auto object-contain brightness-125 filter drop-shadow-[0_0_8px_rgba(45,212,191,0.3)]"
          />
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
