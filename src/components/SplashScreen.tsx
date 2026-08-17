import { Loader2 } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

export function SplashScreen() {
  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-900 transition-colors duration-500">
      <div className="animate-pulse flex flex-col items-center">
        <div className="w-24 h-24 mb-6 relative">
          <div className="absolute inset-0 bg-mdc-blue/20 rounded-full animate-ping"></div>
          <div className="relative w-full h-full bg-white dark:bg-slate-800 rounded-full shadow-lg flex items-center justify-center p-4">
            <BrandLogo />
          </div>
        </div>
        <h1 className="text-2xl font-semibold text-slate-800 dark:text-slate-100 tracking-tight">
          MediSwift
        </h1>
        <p className="text-mdc-blue mt-2 font-medium">Iniciando sistema...</p>
        <Loader2 className="w-6 h-6 text-mdc-blue animate-spin mt-6" />
      </div>
    </div>
  );
}
