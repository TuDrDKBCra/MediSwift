import type { Theme } from '../types';
import { APP_SECTIONS, type AppSection } from '../constants/navigation';

interface Props {
  theme: Theme;
  allowedSections: AppSection[];
}

export function InicioDashboard({ theme, allowedSections }: Props) {
  const visibleSections = APP_SECTIONS.filter(s => allowedSections.includes(s.id) && s.id !== 'inicio');

  return (
    <div className={`flex-1 p-6 lg:p-10 overflow-y-auto ${theme.bg}`}>
      <div className="max-w-6xl mx-auto">
        <h1 className={`text-3xl font-black mb-2 ${theme.text}`}>Bienvenido a MediSwift</h1>
        <p className={`text-base mb-8 ${theme.muted}`}>Seleccione el módulo al que desea acceder.</p>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {visibleSections.map((section) => {
            const Icon = section.icon;
            return (
              <a
                key={section.id}
                href={`#${section.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className={`flex flex-col items-center justify-center p-8 rounded-2xl border transition-all duration-300 ${theme.panel} ${theme.border} hover:-translate-y-1 hover:shadow-lg hover:border-mdc-blue group`}
              >
                <div className={`w-16 h-16 rounded-full flex items-center justify-center mb-4 transition-colors bg-slate-100 dark:bg-slate-800 text-slate-500 group-hover:bg-mdc-blue/10 group-hover:text-mdc-blue`}>
                  <Icon className="w-8 h-8" strokeWidth={1.5} />
                </div>
                <h3 className={`text-lg font-bold ${theme.text}`}>{section.label}</h3>
              </a>
            );
          })}
        </div>
      </div>
    </div>
  );
}
