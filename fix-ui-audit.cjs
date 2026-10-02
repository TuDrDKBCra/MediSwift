const fs = require('fs');
const path = require('path');

// =============================================
// FIX 1: PatientVisitHub — Cambiar icono Alergias de Pill → AlertTriangle
// (AlertTriangle ya está importado en el mismo archivo)
// =============================================
{
  const file = 'src/components/PatientVisitHub.tsx';
  let content = fs.readFileSync(file, 'utf8');
  
  // Cambiar la importación: ya tiene AlertTriangle, quitamos Pill si no se usa en otro lugar
  // El icono Pill en la tarjeta de Alergias (línea 90) → AlertTriangle
  content = content.replace(
    'import { ClipboardList, FileText, AlertTriangle, Activity, Pill, Clock } from \'../constants/icons\';',
    'import { ClipboardList, FileText, AlertTriangle, Activity, Clock } from \'../constants/icons\';'
  );
  
  // Cambiar el ícono en la tarjeta de alergias
  content = content.replace(
    '<Pill className="w-4 h-4" />\n            Alergias',
    '<AlertTriangle className="w-4 h-4" />\n            Alergias'
  );
  
  // Agregar folio del paciente visible en el Hub  
  // Buscar el área debajo del estado para agregar el folio
  content = content.replace(
    '<div className={`text-sm font-semibold ${theme.muted}`}>\n            {patient.camaLabel || patient.areaId ? `Ubicación: ${patient.camaLabel || patient.areaId}` : \'Sin cama asignada\'}\n          </div>',
    `<div className={\`text-sm font-semibold \${theme.muted}\`}>
            {patient.camaLabel || patient.areaId ? \`Ubicación: \${patient.camaLabel || patient.areaId}\` : 'Sin cama asignada'}
          </div>
          {patient.id && (
            <div className={\`text-xs font-mono mt-1 \${theme.muted} opacity-70\`}>
              Folio: {patient.id.slice(0, 8).toUpperCase()}
            </div>
          )}`
  );
  
  fs.writeFileSync(file, content);
  console.log('✅ FIX 1: PatientVisitHub - Icono Alergias + Folio visible');
}

// =============================================
// FIX 2: HomeDashboard — Iconos únicos por KPI
// =============================================
{
  const file = 'src/components/layout/HomeDashboard.tsx';
  let content = fs.readFileSync(file, 'utf8');
  
  // Cambiar importación para añadir más iconos
  content = content.replace(
    "import { Users, ArrowRight, Clock, Heart } from '../../constants/icons';",
    "import { Users, ArrowRight, Clock, Heart, Stethoscope, BedDouble, Activity } from '../../constants/icons';"
  );
  
  // Cambiar icono de KPI "en consulta" de Users → Stethoscope
  content = content.replace(
    '<StatCard theme={theme} label={CENSUS_LABELS.inConsult} value={inConsult} accent="text-mdc-teal" icon={Users} />',
    '<StatCard theme={theme} label={CENSUS_LABELS.inConsult} value={inConsult} accent="text-mdc-teal" icon={Stethoscope} />'
  );
  
  // Cambiar icono de KPI "activos" de Users → Activity
  content = content.replace(
    '<StatCard theme={theme} label={CENSUS_LABELS.active} value={totalActive} accent="text-blue-600 dark:text-sky-400" icon={Users} />',
    '<StatCard theme={theme} label={CENSUS_LABELS.active} value={totalActive} accent="text-blue-600 dark:text-sky-400" icon={Activity} />'
  );
  
  // Cambiar icono de KPI "camas" de Users → BedDouble
  content = content.replace(
    'icon={Users} />\n        </div>',
    'icon={BedDouble} />\n        </div>'
  );
  
  fs.writeFileSync(file, content);
  console.log('✅ FIX 2: HomeDashboard - Iconos únicos por KPI');
}

// =============================================
// FIX 3: TriageDashboard — Indicador de triage más visible + dark: variants
// =============================================
{
  const file = 'src/components/layout/TriageDashboard.tsx';
  let content = fs.readFileSync(file, 'utf8');
  
  // Agregar dark: al mensaje de "no hay pacientes"
  content = content.replace(
    '<div className="p-8 text-center text-slate-500">No hay pacientes en sala de espera.</div>',
    '<div className="p-8 text-center text-slate-500 dark:text-slate-400">No hay pacientes en sala de espera.</div>'
  );
  
  // Hacer el indicador de triage más visible: de w-3 a w-4
  content = content.replace(
    '<div className={`w-3 h-12 rounded-full ${triage.color}`} />',
    '<div className={`w-4 h-14 rounded-full ${triage.color} shadow-sm`} />'
  );
  
  // Cambiar el ícono de cabecera de Activity a Stethoscope para diferenciar de Agenda
  content = content.replace(
    "<Activity className=\"w-7 h-7 text-indigo-600 dark:text-indigo-400\" />",
    "<Stethoscope className=\"w-7 h-7 text-indigo-600 dark:text-indigo-400\" />"
  );
  
  // Añadir Stethoscope a los imports (reemplazando Activity si no se usa más)
  content = content.replace(
    "import { \n  AlertTriangle, \n  Clock, \n  Stethoscope, \n  Activity, \n  Search,\n  User\n} from 'lucide-react';",
    "import { \n  AlertTriangle, \n  Clock, \n  Stethoscope, \n  Search,\n  User\n} from 'lucide-react';"
  );
  
  fs.writeFileSync(file, content);
  console.log('✅ FIX 3: TriageDashboard - Mejor visibilidad + dark: variants');
}

// =============================================
// FIX 4: Crear componente de Toast/Notificación reutilizable
// =============================================
{
  const toastCode = `import { useState, useCallback, useEffect } from 'react';
import { CheckCircle, AlertTriangle, Info, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

interface Toast {
  id: string;
  type: ToastType;
  message: string;
}

interface ToastContainerProps {
  toasts: Toast[];
  onDismiss: (id: string) => void;
}

const TOAST_ICONS = {
  success: CheckCircle,
  error: AlertTriangle,
  info: Info,
  warning: AlertTriangle,
};

const TOAST_STYLES = {
  success: 'bg-emerald-600 text-white border-emerald-700',
  error: 'bg-rose-600 text-white border-rose-700',
  info: 'bg-blue-600 text-white border-blue-700',
  warning: 'bg-amber-500 text-slate-900 border-amber-600',
};

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  return (
    <div className="fixed bottom-6 right-6 z-[9999] flex flex-col gap-2 pointer-events-none">
      {toasts.map((toast) => {
        const Icon = TOAST_ICONS[toast.type];
        return (
          <div
            key={toast.id}
            role="alert"
            aria-live={toast.type === 'error' ? 'assertive' : 'polite'}
            className={\`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-xl shadow-2xl border max-w-sm animate-in fade-in slide-in-from-bottom-4 duration-300 \${TOAST_STYLES[toast.type]}\`}
          >
            <Icon className="w-5 h-5 shrink-0 mt-0.5" aria-hidden />
            <span className="flex-1 text-sm font-semibold leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="shrink-0 opacity-70 hover:opacity-100 transition p-0.5 rounded"
              aria-label="Cerrar notificación"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

// Hook for easy toast management
export function useToast(autoDismissMs = 4500) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback((message: string, type: ToastType = 'info') => {
    const id = \`toast-\${Date.now()}-\${Math.random().toString(36).slice(2)}\`;
    setToasts((prev) => [...prev.slice(-4), { id, type, message }]);
    if (autoDismissMs > 0) {
      setTimeout(() => dismiss(id), autoDismissMs);
    }
    return id;
  }, [autoDismissMs, dismiss]);

  return { toasts, toast, dismiss };
}

// Global singleton for usage outside React (replaces window.alert)
type ToastFn = (message: string, type?: ToastType) => void;
let _globalToast: ToastFn | null = null;

export function registerGlobalToast(fn: ToastFn) {
  _globalToast = fn;
}

/** Drop-in replacement for alert() — use this everywhere instead of alert() */
export function showToast(message: string, type: ToastType = 'info') {
  if (_globalToast) {
    _globalToast(message, type);
  } else {
    // Fallback only if toast system not initialized
    console.warn('[Toast]', type.toUpperCase(), message);
  }
}
`;

  fs.mkdirSync('src/components/ui', { recursive: true });
  fs.writeFileSync('src/components/ui/Toast.tsx', toastCode);
  console.log('✅ FIX 4: Componente Toast reutilizable creado en src/components/ui/Toast.tsx');
}

console.log('\n🎉 Todos los fixes aplicados. Siguiente paso: reemplazar alert() por showToast() en los archivos críticos.');
