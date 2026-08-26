import { Loader2 } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

export function SplashScreen() {
  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center bg-[var(--his-content)] text-[var(--his-text)]">
      <div className="flex flex-col items-center">
        <div className="w-24 h-24 mb-6 relative">
          <div className="absolute inset-0 bg-mdc-teal/20 rounded-full animate-ping" />
          <div className="relative w-full h-full bg-[var(--his-surface)] rounded-full shadow-lg flex items-center justify-center p-4">
            <BrandLogo />
          </div>
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">MediSwift</h1>
        <p className="text-mdc-teal mt-2 font-medium">Iniciando sistema…</p>
        <Loader2 className="w-6 h-6 text-mdc-teal animate-spin mt-6" aria-hidden />
      </div>
    </div>
  );
}
