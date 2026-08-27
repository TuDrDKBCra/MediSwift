import { useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { Patient, Theme } from '../../types';
import type { AppSection } from '../../constants/navigation';
import { APP_SECTIONS } from '../../constants/navigation';
import { BRAND_NAME, BRAND_TAGLINE } from '../../constants/brandMeta';
import { BrandLogo } from '../BrandLogo';
import { ROLE_LABELS } from '../../constants/permissions';
import type { UserRole } from '../../types/auth';
import { AlertTriangle, Users, ArrowRight, Monitor, Download, ShieldCheck } from '../../constants/icons';
import { RoleAccessMap } from '../RoleAccessMap';
import { ExecutivePresentationModal } from './ExecutivePresentationModal';
import { PlatformStatusModal } from './PlatformStatusModal';

interface Props {
  theme: Theme;
  isDark: boolean;
  role: UserRole;
  displayName: string;
  patients: Patient[];
  allowedSections: AppSection[];
  pharmacyPending: number;
  unreadMessages: number;
  onNavigate: (section: AppSection) => void;
}

const SECTION_HINTS: Partial<Record<AppSection, string>> = {
  inicio: 'Panel principal',
  urgencias: 'Cola y atención del turno',
  pacientes: 'Directorio e historias (incluye AcheSwift)',
  farmacia: 'Inventario y despacho',
  aseguradoras: 'Cobranza e informe de compañía',
  reportes: 'Indicadores',
  comunicacion: 'Chat y anuncios',
  usuarios: 'Cuentas del personal',
};

/** Módulos de trabajo del Inicio: el mismo menú de la barra, sin repetir. */
const WORK_ORDER: AppSection[] = [
  'urgencias',
  'pacientes',
  'farmacia',
  'aseguradoras',
];

export function HomeDashboard({
  theme,
  isDark,
  role,
  displayName,
  patients,
  allowedSections,
  pharmacyPending,
  unreadMessages,
  onNavigate,
}: Props) {
  const [showPresentationModal, setShowPresentationModal] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);

  const live = patients.filter((p) => !p.anulado && p.estado !== 'Alta');
  const waitingTriage = live.filter((p) => p.estado === 'Espera Triage').length;
  const inConsult = live.filter((p) => p.estado === 'En Consulta').length;
  const urgentRed = live.filter((p) => p.prioridad === 'Rojo' && p.estado !== 'Alta').length;
  const totalActive = live.filter((p) => p.estado !== 'Alta').length;

  const byId = new Map(APP_SECTIONS.map((s) => [s.id, s]));
  const tiles = WORK_ORDER.map((id) => byId.get(id)).filter(
    (s): s is (typeof APP_SECTIONS)[number] => !!s && allowedSections.includes(s.id),
  );

  const primaryUrgent =
    allowedSections.includes('urgencias') && (waitingTriage > 0 || urgentRed > 0);

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8 space-y-5 sm:space-y-6 pb-8">
      {/* 1. Header Institucional de Bienvenida */}
      <header className={`rounded-2xl border p-5 sm:p-6 lg:p-8 ${theme.panel}`} aria-label="Bienvenida">
        <div className="flex flex-wrap items-center justify-between gap-4 lg:gap-6">
          <div className="flex items-center gap-4">
            <BrandLogo className="h-12 sm:h-14 lg:h-16" alt={BRAND_NAME} />
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-widest text-teal-600 dark:text-teal-400">{BRAND_TAGLINE}</p>
              <h1 className={`text-xl sm:text-2xl lg:text-3xl font-black ${theme.text}`}>{BRAND_NAME}</h1>
              <p className={`text-sm mt-1 ${theme.muted}`}>
                <span className="font-semibold text-mdc-blue dark:text-teal-400">{displayName}</span>
                {' · '}
                {ROLE_LABELS[role]}
              </p>
            </div>
          </div>

          {/* Botones de Presentación Ejecutiva y Transparencia */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPresentationModal(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-mdc-blue hover:bg-mdc-blue-dark text-white font-bold text-xs shadow-md transition transform active:scale-95"
              title="Abrir diapositivas interactivas para presentación institucional"
            >
              <Monitor className="w-4 h-4" />
              <span>Ver Presentación Ejecutiva</span>
            </button>

            <a
              href="/docs/Presentacion_Ejecutiva_MediSwift_Hospital.pptx"
              download
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition"
              title="Descargar presentación en formato PowerPoint / Google Slides"
            >
              <Download className="w-4 h-4" />
              <span>Descargar .PPTX</span>
            </a>

            <button
              type="button"
              onClick={() => setShowStatusModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 font-bold text-xs transition"
              title="Ver aspectos listos y fases de optimización continua"
            >
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Estado & Roadmap</span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. Alerta de Pacientes Prioritarios en Triage */}
      {primaryUrgent && (
        <button
          type="button"
          onClick={() => onNavigate('urgencias')}
          className="w-full rounded-2xl border-2 border-red-600 bg-red-600 hover:bg-red-700 active:bg-red-800 text-white p-5 sm:p-6 lg:p-8 text-left shadow-lg transition group min-h-[88px]"
          aria-label={`Atender pacientes en espera: ${waitingTriage} en triage${urgentRed > 0 ? `, ${urgentRed} urgentes` : ''}`}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider opacity-95">Prioridad ahora</p>
              <h2 className="text-lg sm:text-xl lg:text-2xl font-black mt-1">Atender pacientes en espera</h2>
              <p className="text-sm mt-2 opacity-95">
                {waitingTriage} en triage
                {urgentRed > 0 ? ` · ${urgentRed} urgentes (rojo)` : ''}
                {inConsult > 0 ? ` · ${inConsult} en consulta` : ''}
              </p>
            </div>
            <ArrowRight
              className="w-8 h-8 shrink-0 group-hover:translate-x-1 transition"
              strokeWidth={2}
              aria-hidden
            />
          </div>
        </button>
      )}

      {/* 3. Métricas Rápidas del Censo */}
      {allowedSections.includes('urgencias') && (
        <section aria-label="Resumen de cola" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard
            theme={theme}
            label="En espera"
            value={waitingTriage}
            accent={waitingTriage > 0 ? 'text-red-600' : 'text-teal-600 dark:text-teal-400'}
            icon={Users}
          />
          <StatCard theme={theme} label="Activos" value={totalActive} accent="text-mdc-blue dark:text-sky-400" icon={Users} />
          {urgentRed > 0 && (
            <StatCard theme={theme} label="Urgentes" value={urgentRed} accent="text-red-600" icon={AlertTriangle} />
          )}
          {inConsult > 0 && (
            <StatCard theme={theme} label="En consulta" value={inConsult} accent="text-amber-600 dark:text-amber-400" icon={Users} />
          )}
        </section>
      )}

      {/* 4. Selector de Módulos */}
      <section aria-labelledby="modulos-heading">
        <h2 id="modulos-heading" className={`text-sm font-bold uppercase tracking-wide mb-3 sm:mb-4 ${theme.muted}`}>
          Módulos del hospital
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {tiles.map((section) => {
            const Icon = section.icon;
            const badge =
              (section.id === 'comunicacion' && unreadMessages > 0) ||
              (section.id === 'farmacia' && pharmacyPending > 0);
            const badgeCount = section.id === 'farmacia' ? pharmacyPending : unreadMessages;
            const highlight =
              section.id === 'urgencias' && waitingTriage > 0
                ? 'ring-2 ring-red-500 border-red-400'
                : '';

            return (
              <button
                key={section.id}
                type="button"
                onClick={() => onNavigate(section.id)}
                className={`relative flex flex-col items-center justify-center gap-2 sm:gap-3 p-4 sm:p-6 lg:p-8 rounded-2xl border min-h-[120px] sm:min-h-[148px] lg:min-h-[160px] transition active:scale-[0.98] hover:shadow-md ${theme.panel} ${highlight} ${isDark ? 'hover:bg-slate-700/50' : 'hover:bg-white'}`}
                aria-label={`Ir a ${section.label}${badge ? `, ${badgeCount} pendientes` : ''}`}
              >
                {badge ? (
                  <span className="absolute top-2 right-2 min-w-[22px] h-[22px] rounded-full bg-teal-600 text-white text-[11px] font-bold flex items-center justify-center px-1">
                    {badgeCount > 9 ? '9+' : badgeCount}
                  </span>
                ) : null}
                <Icon className="w-10 h-10 sm:w-12 sm:h-12 lg:w-14 lg:h-14 text-teal-600 dark:text-teal-400" strokeWidth={1.5} aria-hidden />
                <span className={`font-bold text-sm lg:text-base text-center ${theme.text}`}>{section.label}</span>
                <span className={`text-[10px] lg:text-xs text-center leading-tight ${theme.muted}`}>
                  {SECTION_HINTS[section.id]}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {!primaryUrgent && allowedSections.includes('urgencias') && (
        <p className={`text-center text-sm ${theme.muted}`} role="status">
          No hay pacientes en espera de triage. Seleccione un módulo para continuar.
        </p>
      )}

      {/* 5. Mapa de Permisos y Roles */}
      <RoleAccessMap theme={theme} currentRole={role} />

      {/* Modales Ejecutivos */}
      <ExecutivePresentationModal
        isOpen={showPresentationModal}
        theme={theme}
        onClose={() => setShowPresentationModal(false)}
      />

      <PlatformStatusModal
        isOpen={showStatusModal}
        theme={theme}
        onClose={() => setShowStatusModal(false)}
      />
    </div>
  );
}

function StatCard({
  theme,
  label,
  value,
  accent,
  icon: Icon,
}: {
  theme: Theme;
  label: string;
  value: number;
  accent: string;
  icon: LucideIcon;
}) {
  return (
    <div className={`rounded-xl border p-3 sm:p-4 ${theme.panel}`} role="group" aria-label={`${label}: ${value}`}>
      <div className="flex items-center gap-2 mb-1">
        <Icon className={`w-4 h-4 ${accent}`} strokeWidth={1.75} aria-hidden />
        <span className={`text-[10px] uppercase font-bold ${theme.muted}`}>{label}</span>
      </div>
      <div className={`text-2xl sm:text-3xl font-black ${accent}`}>{value}</div>
    </div>
  );
}
